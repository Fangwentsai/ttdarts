/**
 * 條通 15 局制的賽果頁。
 *
 * 舊的 game_result.js 是 16 局、先攻、加成的算法，條通不適用，
 * 所以另外寫一支；版型沿用 styles/common/match-result.css 的 class。
 *
 * 計分：每局 1 分，勝局數較多的一隊再 +2（MATCH_WIN_BONUS）。
 * 主隊在左、客隊在右，跟分紙同方向。
 *
 * 頁面要提供：
 *   ttMeta   = { date, venue, home, away, types: {1:'單人 Count Up', ...}, linkPlayers: true 時名字可點 }
 *   ttSets   = [{ set, home:[...], away:[...], winner:'home'|'away' }, ...]
 *   ttAwards = { home:[{name,tb,hat,wh,bed}], away:[...] }
 */

const TT_MATCH_WIN_BONUS = 2;

// 主隊 → 比賽場地（後台預覽與賽果頁共用）
const TT_VENUES = {
    'BAR ACE夜間飛行': 'BAR ACE',
    'Dally Bar': 'Dally Bar',
    'One9夭夭隊': 'One 9 Bar',
    'One9奈奈隊': 'One 9 Bar',
    '普力獅': '酌燒',
    '普拉斯狼': '酌燒',
    '老地方棒棒': '老地方',
    '夜露思哭': '喨場',
    '蜜蜂讚讚讚': '喨場'
};
function ttVenue(home) { return TT_VENUES[home] || ''; }

const TT_SET_TYPES = {
    1: '單人 Count Up', 2: '單人 501 DI/DO', 3: '雙人 Half It', 4: '單人 501 OI/OO 女子賽',
    5: '單人 Cricket', 6: '雙人 VS ARCHERY', 7: '四人 901 OI/OO', 8: '單人 701 OI/MO',
    9: '雙人 Cricket', 10: '雙人 HIDDEN CR', 11: '單人 HYPER JUMP', 12: '單人 501 硬式 OI/DO',
    13: '雙人 701 TEAM FREEZE', 14: '雙人 701 OI/OO', 15: '四人 Cricket'
};

function ttEsc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 選手名字。有給 team 就連到選手介紹頁（賽果頁通常開在彈窗 iframe 裡，直接在原框跳轉）；
// 後台預覽、demo 不給 team，維持純文字
function ttPlayer(name, team) {
    if (!team || !name) return ttEsc(name);
    return '<a class="player-link" href="/pages/player.html?name=' + encodeURIComponent(name)
        + '&amp;team=' + encodeURIComponent(team) + '">' + ttEsc(name) + '</a>';
}

// 四人賽兩行、每行兩人；雙人賽一行用逗號隔開
function ttNames(list, team) {
    const names = part => part.map(n => ttPlayer(n, team)).join(', ');
    if (list.length >= 4) {
        return '<div class="nm n4">' + names(list.slice(0, 2)) + '<br>' + names(list.slice(2)) + '</div>';
    }
    if (list.length === 3) return '<div class="nm n3">' + names(list) + '</div>';
    return '<div class="nm">' + names(list) + '</div>';
}

function ttCmpRow(label, h, a) {
    const t = h + a || 1;
    const cls = (x, y) => x > y ? 'lead' : (x < y ? 'trail' : '');
    return '<div class="cmp"><div class="cmp-top"><span class="cmp-v ' + cls(h, a) + '">' + h + '</span>'
        + '<span class="cmp-l">' + label + '</span><span class="cmp-v ' + cls(a, h) + '">' + a + '</span></div>'
        + '<div class="cmp-bar"><i style="width:' + (h / t * 100) + '%;background:var(--red)"></i>'
        + '<i style="width:' + (a / t * 100) + '%;background:var(--slate)"></i></div></div>';
}

// 還沒有正式賽果時的版面：賽前排陣，或主場正在記分的 LIVE（meta.live）
function renderTTLineup(root, meta, sets) {
    const won = k => sets.filter(s => s.winner === k).length;
    const h = won('home'), a = won('away');
    const side = (tag, team, mine, other) => '<div class="side"><span class="tag">' + tag + '</span><span class="tname">' + ttEsc(team) + '</span>'
        + (meta.live ? '<span class="tscore ' + (mine >= other ? 'win' : 'lose') + '">' + mine + '</span>' : '') + '</div>';
    const cell = (s, k) => '<td class="pl' + (s.winner === k ? ' win' : '') + '">' + ttNames(s[k], meta[k]) + '</td>';
    root.innerHTML = '<div class="head"><div class="meta"><b>' + ttEsc(meta.date) + '</b>' + (meta.venue ? ' ・ ' + ttEsc(meta.venue) : '') + '</div>'
        + '<div class="scoreline">' + side('主場', meta.home, h, a)
        + (meta.live ? '<div class="state"><b class="tt-live">LIVE</b></div>' : '<div class="state" style="padding:0">排陣</div>')
        + side('客場', meta.away, a, h) + '</div></div>'
        + '<div class="pane"><table class="g"><tr><th>賽局</th><th>' + ttEsc(meta.home) + '</th><th>' + ttEsc(meta.away) + '</th></tr>'
        + sets.map(s => '<tr><td class="st"><div class="l1"><b>SET' + s.set + '</b></div><div class="ty">' + ttEsc(TT_SET_TYPES[s.set]) + '</div></td>'
            + cell(s, 'home') + cell(s, 'away') + '</tr>').join('') + '</table></div>';
}

function renderTTResult(meta, sets, awards) {
    const root = document.getElementById('matchResult');
    if (!root) return;
    awards = awards || { home: [], away: [] };

    // 賽前排陣或 LIVE：同一個版面，還沒有獎勵積分和統計
    if (meta.lineup) return renderTTLineup(root, meta, sets);

    const won = side => sets.filter(s => s.winner === side).length;
    const hw = won('home'), aw = won('away');
    const homeWin = hw > aw;
    const bonus = { home: homeWin ? TT_MATCH_WIN_BONUS : 0, away: homeWin ? 0 : TT_MATCH_WIN_BONUS };
    const total = { home: hw + bonus.home, away: aw + bonus.away };
    const awardSum = (side, k) => (awards[side] || []).reduce((s, r) => s + (r[k] || 0), 0);
    const SW = c => '<i class="sw" style="background:' + c + '"></i>';

    const detRow = (name, sw, side, lose) => '<tr><td>' + SW(sw) + ttEsc(name) + '</td>'
        + '<td>' + won(side) + '</td><td>' + bonus[side] + '</td>'
        + '<td class="fin' + (lose ? ' lose' : '') + '">' + total[side] + '</td></tr>';

    const strip = side => sets.map(s => '<i class="sg ' + (s.winner === side ? (side === 'home' ? 'on-h' : 'on-a') : 'off') + '" style="flex:1">'
        + (s.winner === side ? s.set : '') + '</i>').join('');

    const linkTeam = side => meta.linkPlayers ? meta[side] : '';
    const cell = (s, side) => '<td class="pl' + (s.winner === side ? ' win' : '') + '">' + ttNames(s[side], linkTeam(side)) + '</td>';

    // 統計：每位選手的出賽局數、勝局數，加上三黑
    const statRows = side => {
        const map = {};
        sets.forEach(s => s[side].forEach(n => {
            const p = map[n] || (map[n] = { name: n, played: 0, won: 0, tb: 0, hat: 0, wh: 0, bed: 0 });
            p.played++; if (s.winner === side) p.won++;
        }));
        (awards[side] || []).forEach(a => {
            const p = map[a.name] || (map[a.name] = { name: a.name, played: 0, won: 0, tb: 0, hat: 0, wh: 0, bed: 0 });
            p.tb = a.tb || 0; p.hat = a.hat || 0; p.wh = a.wh || 0; p.bed = a.bed || 0;
        });
        return Object.values(map).sort((x, y) => y.won - x.won || y.played - x.played)
            .map(p => '<tr><td>' + ttPlayer(p.name, linkTeam(side)) + '</td><td>' + p.played + '</td><td>' + p.won + '</td>'
                + ['tb', 'hat', 'wh', 'bed'].map(k => '<td' + (p[k] ? ' class="aw"' : '') + '>' + (p[k] || '') + '</td>').join('') + '</tr>').join('');
    };
    const statHead = '<tr><th>選手</th><th>出賽</th><th>勝局</th><th>三黑</th><th>HAT</th><th>白馬</th><th>床</th></tr>';

    root.innerHTML =
        '<div class="head">'
        + '<div class="meta"><b>' + ttEsc(meta.date) + '</b>' + (meta.venue ? ' ・ ' + ttEsc(meta.venue) : '') + '</div>'
        + '<div class="scoreline">'
        + '<div class="side"><span class="tag">主場</span><span class="tname">' + ttEsc(meta.home) + '</span>'
        + '<span class="tscore ' + (homeWin ? 'win' : 'lose') + '">' + total.home + '</span></div>'
        + '<div class="state">終場</div>'
        + '<div class="side"><span class="tag">客場</span><span class="tname">' + ttEsc(meta.away) + '</span>'
        + '<span class="tscore ' + (homeWin ? 'lose' : 'win') + '">' + total.away + '</span></div>'
        + '</div>'
        + '<table class="det"><tr><th></th><th>勝局數</th><th>勝隊加分</th><th>本場積分</th></tr>'
        + detRow(meta.home, 'var(--red)', 'home', !homeWin) + detRow(meta.away, 'var(--slate)', 'away', homeWin) + '</table>'
        + '</div>'
        + '<div class="sec">' + ttCmpRow('勝局', hw, aw)
        + ttCmpRow('三黑', awardSum('home', 'tb'), awardSum('away', 'tb'))
        + ttCmpRow('HAT', awardSum('home', 'hat'), awardSum('away', 'hat'))
        + ttCmpRow('白馬', awardSum('home', 'wh'), awardSum('away', 'wh'))
        + ttCmpRow('床', awardSum('home', 'bed'), awardSum('away', 'bed')) + '</div>'
        + '<div class="sec">'
        + '<div class="legend"><span>' + SW('var(--red)') + ttEsc(meta.home) + '</span><span>' + hw + ' 局</span></div>'
        + '<div class="strip">' + strip('home') + '</div>'
        + '<div class="legend" style="margin-top:6px"><span>' + SW('var(--slate)') + ttEsc(meta.away) + '</span><span>' + aw + ' 局</span></div>'
        + '<div class="strip">' + strip('away') + '</div></div>'
        + '<div class="tabs"><button class="tab on" data-p="paneGames">賽況</button>'
        + '<button class="tab" data-p="paneStats">統計</button></div>'
        + '<div class="pane" id="paneGames"><table class="g">'
        + '<tr><th>賽局</th><th>' + ttEsc(meta.home) + '</th><th>' + ttEsc(meta.away) + '</th></tr>'
        + sets.map(s => '<tr><td class="st"><div class="l1"><b>SET' + s.set + '</b></div>'
            + '<div class="ty">' + ttEsc((meta.types || {})[s.set] || '') + '</div></td>'
            + cell(s, 'home') + cell(s, 'away') + '</tr>').join('') + '</table></div>'
        + '<div class="pane" id="paneStats" hidden>'
        + '<div class="ptitle">' + SW('var(--red)') + '主場 ' + ttEsc(meta.home) + '</div>'
        + '<table class="g tt-stat">' + statHead + statRows('home') + '</table>'
        + '<div class="ptitle mt">' + SW('var(--slate)') + '客場 ' + ttEsc(meta.away) + '</div>'
        + '<table class="g tt-stat">' + statHead + statRows('away') + '</table></div>';

    root.querySelectorAll('.tab').forEach(b => b.onclick = () => {
        root.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === b));
        ['paneGames', 'paneStats'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.hidden = id !== b.dataset.p;
        });
    });
}
