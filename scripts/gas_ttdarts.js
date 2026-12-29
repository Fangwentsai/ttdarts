/**
 * TTDarts（條通聯盟）後台寫入用 Google Apps Script
 *
 * 部署方式：在 TT 試算表裡「擴充功能 → Apps Script」，把整份貼上，
 * 「部署 → 新增部署作業 → 網頁應用程式」，執行身分選「我」、存取權選「所有人」。
 * 拿到的 /exec 網址填到 Vercel 環境變數 GAS_URL（不要寫進網站程式）。
 *
 * 密鑰：「專案設定 → 指令碼屬性」加 WRITE_SECRET，值跟 Vercel 的 GAS_SECRET 相同。
 * 沒設定或不相符一律拒絕寫入。
 * 改完程式要「部署 → 管理部署作業 → 編輯 → 新版本」才會生效，網址不變。
 *
 * 只處理條通的 15 局制。
 *
 * POST body（JSON 字串，Content-Type 用 text/plain 避免 CORS 預檢）：
 * {
 *   "gameId": "G01",
 *   "gameDate": "2026/12/1",
 *   "homeTeam": "主隊", "awayTeam": "客隊",
 *   "sets": [ { "set": 1, "home": ["小明"], "away": ["小華"], "winner": "home" }, ... 共 15 局 ],
 *   "awards": {
 *     "home": [ { "name": "小明", "tb": 0, "hat": 1, "wh": 0, "bed": 2 } ],
 *     "away": [ ... ]
 *   }
 * }
 *
 * 寫入：
 *   results  每局一列（同一場重送會先刪掉舊的再寫，不會重複）
 *   awards   每位選手一列（同上）
 *   data     每位選手一列出賽／勝場，personal 分頁的公式會自動加總
 *   schedule 該場的比分（勝局數）、勝隊、敗隊，排名公式自動重算
 */

// 試算表 ID：Apps Script 綁在這份試算表上時可以不填，會自動用目前的試算表
var SHEET_ID = '1gXWx_QRm_MZkLvrnecBi0x5QpL2XmsoXZXPGYbUD_nc';

// 條通 15 局的項目，跟分紙、規則頁一致
var SETS = {
  1: { type: '單人 Count Up', kind: 'other' },
  2: { type: '單人 501 DI/DO', kind: '01' },
  3: { type: '雙人 Half It', kind: 'other' },
  4: { type: '單人 501 OI/OO 女子賽', kind: '01' },
  5: { type: '單人 Cricket', kind: 'cr' },
  6: { type: '雙人 VS ARCHERY', kind: 'other' },
  7: { type: '四人 901 OI/OO GALLON', kind: '01' },
  8: { type: '單人 701 OI/MO', kind: '01' },
  9: { type: '雙人 Cricket', kind: 'cr' },
  10: { type: '雙人 HIDDEN CR', kind: 'other' },  // 變化版，不算純 CR
  11: { type: '單人 HYPER JUMP', kind: 'other' },
  12: { type: '單人 501 硬式 OI/DO', kind: '01' },
  13: { type: '雙人 701 TEAM FREEZE', kind: '01' },
  14: { type: '雙人 701 OI/OO', kind: '01' },
  15: { type: '四人 Cricket GALLON', kind: 'cr' }
};
var TOTAL_SETS = 15;

function doGet() {
  return json({ status: 'ok', message: 'TTDarts GAS ready' });
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    // 守門：只收 Vercel 代理（api/save-game.js）帶正確密鑰的請求
    var SECRET = PropertiesService.getScriptProperties().getProperty('WRITE_SECRET');
    if (!SECRET || !data || data.secret !== SECRET) return json({ status: 'error', message: 'unauthorized' });
    TEST = data.test === true ? 'test:' : '';
    TEST_TEAM = data.team;
    // 後台每次拍照辨識都會送一份原始結果過來，記到 ocr_log，之後可以跟正確答案比對
    if (data.action === 'logOcrResult') return json(logOcr(data));
    if (data.action === 'captainStatus') return json({ status: 'success', member: getCaptain(data.sub) });
    if (data.action === 'captainList') return json({ status: 'success', members: listCaptains() });
    if (TEST && data.action === 'lineupPublic') requireCaptain(data.captain); // 測試資料只給管理員看
    if (data.action === 'lineupPublic') return json({ status: 'success', games: publicLineups() });
    if (data.action === 'lineupMine') return json(lineupMine(data));
    if (data.action === 'liveGet') return json(liveGet(data));
    if (data.action === 'resultGet') return json(resultGet(data));
    if (data.action && ['captainApply', 'captainDecide', 'lineupSave', 'lineupExtend', 'liveSave', 'liveFinish', 'resultSave', 'testClear'].indexOf(data.action) < 0) {
      return json({ status: 'error', message: '不支援的動作：' + data.action });
    }
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (data.action === 'captainApply') return json(captainApply(data));
      if (data.action === 'captainDecide') return json(captainDecide(data));
      if (data.action === 'lineupSave') return json(lineupSave(data));
      if (data.action === 'lineupExtend') return json(lineupExtend(data));
      if (data.action === 'resultSave') return json(resultSave(data));
      if (data.action === 'liveSave') return json(liveSave(data));
      if (data.action === 'liveFinish') return json(liveFinish(data));
      if (data.action === 'testClear') return json(testClear(data));
      return json(saveGame(data));
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json({ status: 'error', message: String(err && err.message || err) });
  }
}

function saveGame(d) {
  validate(d);
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');

  // ---- results：每局一列 ----
  var results = ss.getSheetByName('results');
  deleteRowsOfGame(results, 2, d.gameId);
  var resultRows = d.sets.map(function (s) {
    return [d.gameDate, d.gameId, s.set, SETS[s.set].type,
      d.homeTeam, s.home.join('、'), d.awayTeam, s.away.join('、'),
      s.winner === 'home' ? d.homeTeam : d.awayTeam, now];
  });
  appendRows(results, resultRows);

  // ---- awards：每位選手一列，只寫有次數的 ----
  var awards = ss.getSheetByName('awards');
  deleteRowsOfGame(awards, 2, d.gameId);
  var awardRows = [];
  ['home', 'away'].forEach(function (side) {
    var team = side === 'home' ? d.homeTeam : d.awayTeam;
    ((d.awards || {})[side] || []).forEach(function (a) {
      var hat = toInt(a.hat), wh = toInt(a.wh), bed = toInt(a.bed), tb = toInt(a.tb);
      // 欄位：日期, 遊戲編號, 隊伍, 選手, HAT, 白馬, 床, 三黑, 寫入時間（三黑後加，放在床後面，原本的欄不動）
      if (a.name && (hat || wh || bed || tb)) awardRows.push([d.gameDate, d.gameId, team, a.name, hat, wh, bed, tb, now]);
    });
  });
  appendRows(awards, awardRows);

  // ---- data：每位選手的出賽／勝場 ----
  var stats = {};
  d.sets.forEach(function (s) {
    var kind = SETS[s.set].kind;
    ['home', 'away'].forEach(function (side) {
      var team = side === 'home' ? d.homeTeam : d.awayTeam;
      var won = s.winner === side;
      s[side].forEach(function (name) {
        var k = team + '\u0000' + name;
        var p = stats[k] || (stats[k] = { team: team, name: name, p01: 0, w01: 0, pcr: 0, wcr: 0, pall: 0, wall: 0 });
        p.pall++; if (won) p.wall++;
        if (kind === '01') { p.p01++; if (won) p.w01++; }
        if (kind === 'cr') { p.pcr++; if (won) p.wcr++; }
      });
    });
  });
  var dataSheet = ss.getSheetByName('data');
  deleteRowsOfGame(dataSheet, 10, d.gameId);
  appendRows(dataSheet, Object.keys(stats).map(function (k) {
    var p = stats[k];
    // 選手, 01出賽, 01勝場, CR出賽, CR勝場, 合計出賽, 合計勝場, 先攻數(條通不用，固定 0), 日期, 遊戲編號, 隊伍
    return [p.name, p.p01, p.w01, p.pcr, p.wcr, p.pall, p.wall, 0, d.gameDate, d.gameId, p.team];
  }));

  // ---- schedule：比分 = 勝局數 ----
  var homeWins = d.sets.filter(function (s) { return s.winner === 'home'; }).length;
  var awayWins = TOTAL_SETS - homeWins;
  var sched = ss.getSheetByName('schedule');
  var ids = sched.getRange(2, 1, Math.max(sched.getLastRow() - 1, 1), 1).getValues();
  var row = -1;
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]).trim() === d.gameId) { row = i + 2; break; }
  var scheduleUpdated = false;
  if (row > 0) {
    var winner = homeWins > awayWins ? d.homeTeam : d.awayTeam;
    var loser = homeWins > awayWins ? d.awayTeam : d.homeTeam;
    sched.getRange(row, 4).setValue(awayWins);          // D 客場分數
    sched.getRange(row, 6).setValue(homeWins);          // F 主場分數
    sched.getRange(row, 9, 1, 2).setValues([[winner, loser]]); // I 勝、J 敗
    sched.getRange(row, 12, 1, 2).setValues([['', '']]);       // L/M 和局（15 局不會和）
    scheduleUpdated = true;
  }

  // 有正式賽果了，LIVE 就結束（主場送出或主辦在後台登錄都會走到這裡）
  PropertiesService.getScriptProperties().deleteProperty(LIVE_PREFIX + d.gameId);

  return {
    status: 'success',
    gameId: d.gameId,
    timestamp: new Date().toISOString(),
    score: { home: homeWins, away: awayWins },
    rows: { results: resultRows.length, awards: awardRows.length, data: Object.keys(stats).length },
    scheduleUpdated: scheduleUpdated,
    warning: scheduleUpdated ? '' : 'schedule 找不到 ' + d.gameId + '，比分沒有寫入賽程表'
  };
}

function logOcr(d) {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('ocr_log');
  if (!sheet) return { status: 'error', message: '沒有 ocr_log 分頁' };
  var text = JSON.stringify(d.result || {});
  // 單一儲存格上限 50000 字
  sheet.appendRow([d.timestamp || new Date().toISOString(), d.gameCode || '', d.homeTeam || '', d.awayTeam || '', text.slice(0, 49000)]);
  return { status: 'success' };
}

// ===== 隊長／副隊長權限 =====
// 名單存在指令碼屬性（只有擁有這份 Apps Script 的人看得到），不寫進試算表，因為網站會公開讀試算表。
// 每人一筆：captain:<LINE 使用者代號> → { name, team, role, nick, status: 'pending' | 'approved', at }
var CAPTAIN_PREFIX = 'captain:';
// 管理員（member.admin，只能由主辦在後台設定）可以用測試模式操作任何一場、任何一隊、不限時間。
// 測試資料存在 test:lineup:、test:live:，跟正式的分開；送出也不寫試算表。每次請求由 doPost 重設。
var TEST = '', TEST_TEAM = '';
var MAX_PENDING = 50;
var MAX_ADMINS = 3;
var MAX_VICE = 2;   // 每隊副隊長人數

function captainKey(sub) {
  if (!/^U[0-9a-f]{32}$/.test(String(sub || ''))) throw new Error('使用者代號格式錯誤');
  return CAPTAIN_PREFIX + sub;
}

function getCaptain(sub) {
  var raw = PropertiesService.getScriptProperties().getProperty(captainKey(sub));
  return raw ? JSON.parse(raw) : null;
}

function listCaptains() {
  var all = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(all).filter(function (k) { return k.indexOf(CAPTAIN_PREFIX) === 0; }).map(function (k) {
    var m = JSON.parse(all[k]);
    m.sub = k.slice(CAPTAIN_PREFIX.length);
    return m;
  });
}

function requireCaptain(sub) {
  var m = getCaptain(sub);
  if (!m || m.status !== 'approved') throw new Error('你的隊長權限還沒核准，或已被移除');
  if (TEST) {
    if (!m.admin) throw new Error('只有管理員可以用測試模式');
    m.team = TEST_TEAM;
  }
  return m;
}

// 正式資料的管理員功能（延長排陣、修改賽果），測試模式不能用
function requireAdmin(sub) {
  if (TEST) throw new Error('測試模式不能用這個功能');
  var m = requireCaptain(sub);
  if (!m.admin) throw new Error('只有管理員可以操作');
  return m;
}

// 管理員不佔名額，他們的隊伍只是申請時選的
function checkVice(sub, team, role) {
  if (role !== '副隊長') return;
  var n = listCaptains().filter(function (m) { return m.sub !== sub && m.status === 'approved' && !m.admin && m.team === team && m.role === role; }).length;
  if (n >= MAX_VICE) throw new Error(team + ' 已經有 ' + MAX_VICE + ' 位副隊長，要換人請先移除其中一位');
}

function captainApply(d) {
  var old = getCaptain(d.sub);
  if (old && old.status === 'approved') throw new Error('你已經是 ' + old.team + ' ' + old.role + '，要更改請聯絡主辦');
  checkVice(d.sub, d.team, d.role);
  var pending = listCaptains().filter(function (m) { return m.status === 'pending'; }).length;
  if (!old && pending >= MAX_PENDING) throw new Error('待審核的申請太多，請聯絡主辦');
  var member = {
    name: String(d.name || '').slice(0, 40), team: d.team, role: d.role, nick: d.nick, status: 'pending',
    at: Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm')
  };
  PropertiesService.getScriptProperties().setProperty(captainKey(d.sub), JSON.stringify(member));
  return { status: 'success', member: member };
}

// decision: 'approve' 核准、'remove' 拒絕申請或移除權限、'admin'／'unadmin' 設定或取消管理員
function captainDecide(d) {
  var props = PropertiesService.getScriptProperties();
  var member = getCaptain(d.sub);
  if (!member) throw new Error('找不到這筆申請，請重新整理');
  if (d.decision === 'remove') {
    props.deleteProperty(captainKey(d.sub));
  } else if (d.decision === 'approve') {
    // 主辦看到的內容和現在的不同（對方剛改過申請），就不要核准
    if (member.team !== d.team || member.nick !== d.nick || member.role !== d.role) throw new Error('申請內容已變更，請重新整理再確認');
    checkVice(d.sub, member.team, member.role);
    member.status = 'approved';
    props.setProperty(captainKey(d.sub), JSON.stringify(member));
  } else if (d.decision === 'admin' || d.decision === 'unadmin') {
    if (member.status !== 'approved') throw new Error('要先核准才能設為管理員');
    if (d.decision === 'admin' && !member.admin && listCaptains().filter(function (m) { return m.admin; }).length >= MAX_ADMINS) {
      throw new Error('管理員最多 ' + MAX_ADMINS + ' 位，請先取消其中一位');
    }
    member.admin = d.decision === 'admin';
    props.setProperty(captainKey(d.sub), JSON.stringify(member));
  } else {
    throw new Error('不支援的決定');
  }
  return { status: 'success', members: listCaptains() };
}

// 從賽程表找一場比賽
function findGame(gameId) {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var sched = ss.getSheetByName('schedule');
  // A 編號, B 日期, C 客隊, D 客分, E vs, F 主分, G 主隊（用畫面上的文字，跟網站讀到的一致）
  var rows = sched.getRange(2, 1, Math.max(sched.getLastRow() - 1, 1), 7).getDisplayValues();
  var row = rows.filter(function (r) { return r[0].trim() === gameId; })[0];
  if (!row) throw new Error('賽程表找不到 ' + gameId);
  return { date: row[1].trim(), away: row[2].trim(), home: row[6].trim(), scored: row[3].trim() !== '' || row[5].trim() !== '' };
}

// 台灣時間當天 00:00。賽程表的日期有年份（2026/12/29）
function dayStart(s) {
  var t = new Date(String(s).replace(/-/g, '/') + ' 00:00:00 +0800');
  if (!/^\d{4}\D/.test(s) || isNaN(t.getTime())) throw new Error('賽程表日期格式錯誤：' + s);
  return t;
}

// ===== 賽前排陣 =====
// 存在指令碼屬性 lineup:<場次> → { date, home: { sets, by, at }, away: {...}, until: 管理員延長到幾點（毫秒） }
// 兩隊都存好才對外公開；公開後就不能再改。沒公開前的內容不能寫進試算表，網站和任何人都讀得到。
var LINEUP_PREFIX = 'lineup:';
var LINEUP_DAYS = 5;   // 比賽日前 5 天開放
var DAY_MS = 86400000;
var LINEUP_CLOSE_MS = (21 * 60 + 5) * 60000;  // 比賽日 21:05 截止，跟 js/lineup-rules.js 的 CLOSE_TIME 一致
var LINEUP_EXTEND_MS = 30 * 60000;            // 管理員按一次延長 30 分鐘

function getLineup(gameId) {
  var raw = PropertiesService.getScriptProperties().getProperty(TEST + LINEUP_PREFIX + gameId);
  return raw ? JSON.parse(raw) : {};
}

// 這場排陣收到什麼時候
function lineupDeadline(l, start) {
  return Math.max(start + LINEUP_CLOSE_MS, l.until || 0);
}

// 管理員延長排陣：從現在或原本的截止時間（取較晚的）再加 30 分鐘，最晚到當天 24:00
function lineupExtend(d) {
  requireAdmin(d.captain);
  var g = findGame(d.gameId), start = dayStart(g.date).getTime(), now = Date.now();
  if (g.scored || now >= start + DAY_MS) throw new Error('這場比賽已經結束，不能延長排陣');
  if (now < start - LINEUP_DAYS * DAY_MS) throw new Error('這場還沒開放排陣');
  if (getLive(d.gameId)) throw new Error('主場已經開始記分，不能延長排陣');
  var l = getLineup(d.gameId);
  if (l.home && l.away) throw new Error('兩隊都排好了，不用延長');
  var old = lineupDeadline(l, start);
  if (old >= start + DAY_MS) throw new Error('最晚只能延長到當天 24:00');
  l.date = g.date;
  l.until = Math.min(Math.max(now, old) + LINEUP_EXTEND_MS, start + DAY_MS);
  PropertiesService.getScriptProperties().setProperty(LINEUP_PREFIX + d.gameId, JSON.stringify(l));
  return { status: 'success', until: l.until };
}

function lineupSide(m, g) {
  if (m.team === g.home) return 'home';
  if (m.team === g.away) return 'away';
  throw new Error('只能排自己隊（' + m.team + '）的比賽');
}

function lineupMine(d) {
  var m = requireCaptain(d.captain);
  var side = lineupSide(m, findGame(d.gameId));
  var l = getLineup(d.gameId);
  return {
    status: 'success', side: side, mine: l[side] || null,
    otherReady: !!l[side === 'home' ? 'away' : 'home'], published: !!(l.home && l.away)
  };
}

function lineupSave(d) {
  var m = requireCaptain(d.captain);
  if (m.team !== d.team) throw new Error('你的隊伍已變更，請重新登入');
  var g = findGame(d.gameId);
  var side = lineupSide(m, g);
  var start = dayStart(g.date).getTime(), now = Date.now();
  if (!TEST && now < start - LINEUP_DAYS * DAY_MS) throw new Error('比賽前 ' + LINEUP_DAYS + ' 天才開放排陣');
  if (!TEST && (g.scored || now >= start + DAY_MS)) throw new Error('這場比賽已經結束，不能再排陣');
  if (getLive(d.gameId)) throw new Error('主場已經開始記分，不能再排陣');

  var l = getLineup(d.gameId);
  if (l.home && l.away) throw new Error('排陣已經公開，不能再改');
  if (!TEST && now >= lineupDeadline(l, start)) throw new Error('排陣已經截止，要延長請聯絡管理員');
  // 對手已經存好，這一存就會公開：要隊長明確同意（對手可能在他編輯時才存好）
  if (l[side === 'home' ? 'away' : 'home'] && !d.confirmPublish) return { status: 'confirm', message: '對手已經排好，存檔後會立刻公開' };
  l.date = g.date;
  l[side] = { sets: d.sets, by: m.nick, at: Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm') };
  PropertiesService.getScriptProperties().setProperty(TEST + LINEUP_PREFIX + d.gameId, JSON.stringify(l));
  return { status: 'success', published: !!(l.home && l.away) };
}

// 給所有訪客看的：只說哪隊存好了，兩隊都好才附上內容
function publicLineups() {
  var all = PropertiesService.getScriptProperties().getProperties(), out = {};
  Object.keys(all).forEach(function (k) {
    if (k.indexOf(TEST + LINEUP_PREFIX) !== 0) return;
    var l = JSON.parse(all[k]);
    if (!TEST && Date.now() > dayStart(l.date).getTime() + 3 * DAY_MS) return; // 打完的看賽果就好
    var g = { home: !!l.home, away: !!l.away };
    if (l.until) g.until = l.until;
    if (g.home && g.away) g.sets = l.home.sets.map(function (names, i) { return { set: i + 1, home: names, away: l.away.sets[i] }; });
    out[k.slice((TEST + LINEUP_PREFIX).length)] = g;
  });
  // 主場點了第一局的勝方之後才算 LIVE；在那之前的換人不公開
  Object.keys(all).forEach(function (k) {
    if (k.indexOf(TEST + LIVE_PREFIX) !== 0) return;
    var l = JSON.parse(all[k]);
    if (!l.started || (!TEST && Date.now() > dayStart(l.date).getTime() + 2 * DAY_MS)) return;
    var id = k.slice((TEST + LIVE_PREFIX).length);
    out[id] = { home: true, away: true, live: true, sets: l.sets };
  });
  return out;
}

// ===== 比賽當晚記分（只有主場隊長、副隊長）=====
// live:<場次> → { date, home, away, started, sets: [{ set, home, away, winner }], awards: { home: { 暱稱: { tb, hat, wh, bed } }, away } }
// 逐局先記在這裡，15 局打完、填好特殊獎才一次寫進試算表，排名不會算到打一半的比賽
var LIVE_PREFIX = 'live:';
var LIVE_FROM_HOUR = 20;          // 比賽日 20:00 起可以記分
var LIVE_UNPUBLISHED_HOUR = 20.5; // 有一隊沒排好就等 20:30 開賽才開放，不然主場會先看到對手排陣
var LIVE_UNTIL_HOUR = 36;         // 到隔天中午
var SET_PLAYERS = { 1: 1, 2: 1, 3: 2, 4: 1, 5: 1, 6: 2, 7: 4, 8: 1, 9: 2, 10: 2, 11: 1, 12: 1, 13: 2, 14: 2, 15: 4 };

function getLive(gameId) {
  var raw = PropertiesService.getScriptProperties().getProperty(TEST + LIVE_PREFIX + gameId);
  return raw ? JSON.parse(raw) : null;
}

function putLive(gameId, l) {
  PropertiesService.getScriptProperties().setProperty(TEST + LIVE_PREFIX + gameId, JSON.stringify(l));
}

// 檢查身分和時間，回傳目前的記分狀態；還沒開始記就用排陣當底
function openLive(d) {
  var m = requireCaptain(d.captain);
  var g = findGame(d.gameId);
  if (m.team !== g.home) throw new Error('只有主場（' + g.home + '）的隊長、副隊長可以記分');
  var hours = (Date.now() - dayStart(g.date).getTime()) / 3600000;
  if (!TEST) {
    if (g.scored) throw new Error('這場比賽已經有正式賽果，要更正請聯絡主辦');
    if (hours < LIVE_FROM_HOUR) throw new Error('比賽當天 ' + LIVE_FROM_HOUR + ':00 開放記分');
    if (hours >= LIVE_UNTIL_HOUR) throw new Error('記分時間已過，請聯絡主辦登錄');
  }
  var live = getLive(d.gameId);
  if (live) return live;

  var l = getLineup(d.gameId);
  if (!TEST && !(l.home && l.away) && hours < LIVE_UNPUBLISHED_HOUR) throw new Error('兩隊排陣還沒公開，20:30 起可以直接記分');
  // 主場自己還能排陣時先不給看，不然會先看到對手的排陣再排
  if (!TEST && l.away && !l.home && Date.now() < lineupDeadline(l, dayStart(g.date).getTime())) throw new Error('對手已經排好，請先排陣再記分');
  var sets = [];
  for (var i = 0; i < TOTAL_SETS; i++) {
    sets.push({ set: i + 1, home: l.home ? l.home.sets[i] : [], away: l.away ? l.away.sets[i] : [], winner: null });
  }
  return { date: g.date, home: g.home, away: g.away, started: false, sets: sets };
}

function liveReply(live) {
  return { status: 'success', live: { date: live.date, home: live.home, away: live.away, started: live.started, sets: live.sets, awards: live.awards || { home: {}, away: {} } } };
}

function liveGet(d) {
  return liveReply(openLive(d));
}

// 一次只改一局的一件事，隊長和副隊長同時操作也不會互相蓋掉
// change: { set, winner: 'home' | 'away' | null } 或 { set, side, names }，特殊獎是 { award: 'hat', side, name, add: 1 | -1 }
function liveSave(d) {
  var live = openLive(d), c = d.change || {};
  if (c.award) {
    addAward(live, c);
    putLive(d.gameId, live);
    return liveReply(live);
  }
  var s = live.sets[c.set - 1];
  if (!s) throw new Error('局數錯誤');
  var need = SET_PLAYERS[c.set];
  if (c.side === 'home' || c.side === 'away') {
    if (!Array.isArray(c.names) || c.names.length !== need) throw new Error('SET' + c.set + ' 需要 ' + need + ' 人');
    var played = 0;
    c.names.forEach(function (n, i) {
      if (c.names.indexOf(n) !== i) throw new Error('SET' + c.set + ' 有人重複');
      played = live.sets.filter(function (x) { return x !== s && x[c.side].indexOf(n) >= 0; }).length + 1;
      if (played > 8) throw new Error(n + ' 已經排了 8 局');
    });
    s[c.side] = c.names;
  } else if (c.winner === 'home' || c.winner === 'away' || c.winner === null) {
    if (s.home.length !== need || s.away.length !== need) throw new Error('SET' + c.set + ' 還沒填好雙方選手');
    s.winner = c.winner;
    if (c.winner) live.started = true;
  } else {
    throw new Error('不支援的修改');
  }
  putLive(d.gameId, live);
  return liveReply(live);
}

// 特殊獎一次加一或減一，兩個人同時記也都算得到
function addAward(live, c) {
  if (['tb', 'hat', 'wh', 'bed'].indexOf(c.award) < 0 || (c.side !== 'home' && c.side !== 'away') || (c.add !== 1 && c.add !== -1)) throw new Error('特殊獎格式錯誤');
  var all = live.awards || (live.awards = { home: {}, away: {} });
  var a = all[c.side][c.name];
  if (c.add > 0 && !live.sets.some(function (s) { return s[c.side].indexOf(c.name) >= 0; })) throw new Error(c.name + ' 不在這場的名單，請先換人');
  if (!a) a = all[c.side][c.name] = {};
  a[c.award] = Math.min(Math.max(toInt(a[c.award]) + c.add, 0), 99);
  if (!a.tb && !a.hat && !a.wh && !a.bed) delete all[c.side][c.name];
}

function liveFinish(d) {
  var live = openLive(d);
  // 用比賽中逐次記下來的；舊版網頁會自己帶 awards 過來
  var given = d.awards || { home: awardRows(live, 'home'), away: awardRows(live, 'away') };
  var awards = { home: [], away: [] };
  ['home', 'away'].forEach(function (side) {
    (given[side] || []).forEach(function (a) {
      var ok = live.sets.some(function (s) { return s[side].indexOf(a.name) >= 0; });
      if (!ok) throw new Error(a.name + ' 有特殊獎但這場沒有出賽，請先扣掉，或把人換回去');
      awards[side].push({ name: a.name, tb: toInt(a.tb), hat: toInt(a.hat), wh: toInt(a.wh), bed: toInt(a.bed) });
    });
  });
  // saveGame 會檢查 15 局都有勝方
  var game = { gameId: d.gameId, gameDate: live.date, homeTeam: live.home, awayTeam: live.away, sets: live.sets, awards: awards };
  if (!TEST) return saveGame(game);
  validate(game);
  return testClear(d);
}

function awardRows(live, side) {
  var all = (live.awards || {})[side] || {};
  return Object.keys(all).map(function (n) { return { name: n, tb: all[n].tb, hat: all[n].hat, wh: all[n].wh, bed: all[n].bed }; });
}

// ===== 管理員修改正式賽果 =====
// 讀出來的格式跟記分一樣（live），前端共用同一個畫面。version 是寫入時間，存檔時拿來確認中間沒有別人改過
function readResult(gameId) {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
  var rowsOf = function (name, cols) {
    var sheet = ss.getSheetByName(name);
    return sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), cols).getDisplayValues()
      .filter(function (r) { return r[1].trim() === gameId; });
  };
  var split = function (v) { return v.split('、').map(function (x) { return x.trim(); }).filter(Boolean); };
  var rows = rowsOf('results', 10);
  if (rows.length !== TOTAL_SETS) throw new Error(rows.length ? '這場的賽果不是 15 局，請直接看試算表' : '這場還沒有正式賽果');
  var home = rows[0][4], away = rows[0][6], awards = { home: {}, away: {} };
  rowsOf('awards', 8).forEach(function (r) {
    var side = r[2] === home ? 'home' : (r[2] === away ? 'away' : null);
    if (side) awards[side][r[3].trim()] = { hat: toInt(r[4]), wh: toInt(r[5]), bed: toInt(r[6]), tb: toInt(r[7]) };
  });
  return {
    version: rows[0][9],
    live: {
      date: rows[0][0], home: home, away: away, started: true, awards: awards,
      sets: rows.map(function (r) { return { set: Number(r[2]), home: split(r[5]), away: split(r[7]), winner: r[8] === home ? 'home' : 'away' }; })
        .sort(function (a, b) { return a.set - b.set; })
    }
  };
}

function resultGet(d) {
  requireAdmin(d.captain);
  var r = readResult(d.gameId);
  return { status: 'success', live: r.live, version: r.version };
}

// 隊伍和日期沿用原本的，只能改選手、勝方、特殊獎。名單由 api/result.js 核對
function resultSave(d) {
  var m = requireAdmin(d.captain), old = readResult(d.gameId);
  if (d.version !== old.version) throw new Error('這場賽果剛剛有人改過，請重新整理再改');
  var next = { sets: d.sets, awards: d.awards || {} }, awards = {};
  ['home', 'away'].forEach(function (side) {
    awards[side] = awardRows(next, side);
    awards[side].forEach(function (a) {
      if (!d.sets.some(function (s) { return s[side].indexOf(a.name) >= 0; })) throw new Error(a.name + ' 有特殊獎但這場沒有出賽，請先扣掉，或把人換回去');
    });
  });
  var game = { gameId: d.gameId, gameDate: old.live.date, homeTeam: old.live.home, awayTeam: old.live.away, sets: d.sets, awards: awards };
  validate(game);
  // 留一份修改前的內容，改錯了主辦可以在指令碼屬性找回來
  PropertiesService.getScriptProperties().setProperty('resultold:' + d.gameId, JSON.stringify({
    by: m.nick, at: Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm'), result: old.live
  }));
  return saveGame(game);
}

// 清掉管理員在這一場的測試資料，不會動到正式的
function testClear(d) {
  if (!TEST) throw new Error('只能清除測試資料');
  requireCaptain(d.captain);
  var props = PropertiesService.getScriptProperties();
  props.deleteProperty(TEST + LINEUP_PREFIX + d.gameId);
  props.deleteProperty(TEST + LIVE_PREFIX + d.gameId);
  return { status: 'success', test: true };
}

function validate(d) {
  if (!d || !/^G\d+$/.test(String(d.gameId || ''))) throw new Error('gameId 格式錯誤，例如 G01');
  if (!d.homeTeam || !d.awayTeam) throw new Error('缺少主隊或客隊');
  if (!Array.isArray(d.sets) || d.sets.length !== TOTAL_SETS) throw new Error('sets 必須剛好 15 局');
  var seen = {};
  d.sets.forEach(function (s) {
    if (!SETS[s.set]) throw new Error('SET 編號錯誤：' + s.set);
    if (seen[s.set]) throw new Error('SET' + s.set + ' 重複');
    seen[s.set] = true;
    if (s.winner !== 'home' && s.winner !== 'away') throw new Error('SET' + s.set + ' 沒有勝方');
    s.home = (s.home || []).filter(Boolean);
    s.away = (s.away || []).filter(Boolean);
  });
}

// 刪掉某一欄等於 gameId 的所有列（從下往上刪，列號才不會跑掉）
function deleteRowsOfGame(sheet, col, gameId) {
  var last = sheet.getLastRow();
  if (last < 2) return;
  var vals = sheet.getRange(2, col, last - 1, 1).getValues();
  for (var i = vals.length - 1; i >= 0; i--) {
    if (String(vals[i][0]).trim() === gameId) sheet.deleteRow(i + 2);
  }
}

function appendRows(sheet, rows) {
  if (!rows.length) return;
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
}

function toInt(v) {
  var n = parseInt(v, 10);
  return isNaN(n) || n < 0 ? 0 : n;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
