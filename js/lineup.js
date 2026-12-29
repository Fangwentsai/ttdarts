/**
 * 賽前排陣
 *   - 訪客：ttLineups() 讀公開狀態（preview 的「已排陣」、公開後的排陣頁）
 *   - 隊長：賽程頁自己隊、賽前 5 天內的比賽出現「排陣」按鈕
 * 權限和開放時間由 api/lineup.js 與 GAS 檢查，這裡只管畫面。
 */
(function () {
    'use strict';
    const OPEN_DAYS = 5, DAY = 86400000;
    let lineupsPromise = null, mePromise = null;

    const api = async (url, body) => {
        try {
            const r = await fetch(url, body
                ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
                : undefined);
            return await r.json();
        } catch (e) {
            return { status: 'error', message: '連線失敗，請檢查網路' };
        }
    };

    /** { G13: { home, away, sets? } }；讀不到就當作還沒有人排 */
    window.ttLineups = function (refresh) {
        if (!lineupsPromise || refresh) {
            const last = lineupsPromise || Promise.resolve({});
            lineupsPromise = api('/api/lineup').then(r => (r.status === 'success' ? r.games : last)); // 失敗就沿用上次的
        }
        return lineupsPromise;
    };
    const captain = () => mePromise || (mePromise = api('/api/captain').then(r => {
        if (r.status === 'success') rememberUser(r);
        paintUser();
        return (r.status === 'success' && r.member && r.member.status === 'approved') ? r.member : null;
    }));

    // ===== 選單：登入後「登入」換成名字和登出 =====
    // 名字記在這支手機，只用來顯示；沒登入過的訪客不必為了選單多打一次伺服器
    const USER_KEY = 'ttUser';
    function rememberUser(r) {
        try {
            if (r.user) localStorage.setItem(USER_KEY, JSON.stringify({ name: (r.member && r.member.nick) || r.user.name || '已登入', ok: !!r.member && r.member.status === 'approved' }));
            else localStorage.removeItem(USER_KEY);
        } catch (e) { /* 無痕模式：選單維持「登入」 */ }
    }
    function savedUser() {
        try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch (e) { return null; }
    }
    async function logout() {
        if (!confirm('要登出嗎？')) return;
        const r = await api('/api/captain', { action: 'logout' });
        if (r.status !== 'success') return alert(r.message);
        rememberUser({ user: null });
        location.reload();
    }
    function paintUser() {
        const user = savedUser();
        const login = document.getElementById('navLogin'), side = document.querySelector('.sidebar-btn.admin-link');
        const old = document.getElementById('navUser');
        if (old) old.remove();
        if (login) {
            login.style.display = user ? 'none' : '';
            login.parentElement.classList.toggle('signed-in', !!user);
            if (user) login.after(el('div', { id: 'navUser' },
                // 核准過的到賽程頁；還在等核准的到申請頁看進度
                el('a', { href: 'javascript:void(0)', className: 'nav-name', textContent: user.name, onclick: () => (user.ok ? loadContent(SEASONS[CURRENT_SEASON].schedulePage) : window.open('pages/admin.html', '_blank')) }),
                el('a', { href: 'javascript:void(0)', className: 'nav-logout', textContent: '登出', onclick: logout })));
        }
        if (side) {
            side.textContent = user ? `登出（${user.name}）` : '登入';
            side.onclick = user ? logout : () => window.open('pages/admin.html', '_blank');
        }
    }
    /** main.js 載入首頁時呼叫；有登入紀錄才跟伺服器確認是不是還有效 */
    window.initUserNav = () => { paintUser(); if (savedUser()) captain(); };
    // 登入是開新分頁，原本這頁也要跟著換
    window.addEventListener('storage', e => { if (e.key === USER_KEY) paintUser(); });

    function el(tag, props = {}, ...children) {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    }

    // ===== 賽程頁 =====
    function startOf(date) {
        const [y, m, d] = String(date).split('/').map(Number);
        return Date.parse(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T00:00:00+08:00`);
    }

    /** 排陣收到什麼時候：比賽日 21:05，或管理員延長後的時間 */
    const deadline = (date, st) => Math.max(startOf(date) + LineupRules.CLOSE_MS, (st && st.until) || 0);
    const isAdmin = async () => !!(savedUser() && ((await captain()) || {}).admin);

    /** match-preview.js 畫完後呼叫：管理員可以延長排陣 */
    window.ttPreviewAdmin = async function (header, gameId, st) {
        const row = document.querySelector(`[data-game="${gameId}"][data-date]`);
        if (!row || !(await isAdmin()) || !header.isConnected) return;
        const start = startOf(row.dataset.date), now = Date.now();
        if (now < start - OPEN_DAYS * DAY || now >= start + DAY) return;
        const label = el('span'), btn = el('button', { type: 'button', textContent: '延長排陣 30 分鐘' });
        const show = until => {
            const at = until >= start + DAY ? '24:00' : new Date(until).toLocaleTimeString('en-GB', { timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit' });
            label.textContent = `排陣 ${at} 截止${until <= Date.now() ? '（已截止）' : ''}`;
        };
        show(deadline(row.dataset.date, st));
        btn.onclick = async () => {
            btn.disabled = true;
            const r = await api('/api/lineup', { action: 'extend', gameId });
            btn.disabled = false;
            if (r.status !== 'success') return alert(r.message);
            show(r.until);
            window.ttLineups(true);
        };
        header.append(el('div', { className: 'mp-admin' }, label, btn));
    };

    /** main.js 畫完賽程表後呼叫。games: [{ gameNumber, date, homeTeam, awayTeam, homeScore, awayScore }] */
    window.initLineupSchedule = async function (games) {
        const me = await captain();
        if (!me) return;
        const hint = document.querySelector('.schedule-hint');
        if (hint && !document.querySelector('.lineup-bar')) {
            hint.before(el('div', { className: 'lineup-bar' },
                el('span', { textContent: `${me.team} ${me.role} ${me.nick}` }),
                ...(me.admin ? [el('button', { type: 'button', textContent: testMode() ? '結束測試' : '測試模式', onclick: () => { sessionStorage.setItem('ttTest', testMode() ? '' : '1'); location.reload(); } })] : []),
                el('button', { type: 'button', textContent: '登出', onclick: logout })));
        }
        if (me.admin && testMode()) return games.forEach(paintTest);
        // 賽程表上還沒打的比賽，管理員點了也能開預覽（延長排陣）
        if (me.admin) games.filter(g => !(g.homeScore && g.awayScore)).forEach(g => {
            const row = document.querySelector(`tr[data-game="${g.gameNumber}"]`);
            if (!row) return;
            row.style.cursor = 'pointer';
            row.onclick = () => openMatchPreview(g.homeTeam, g.awayTeam, g.gameNumber);
        });
        const open = games.filter(g => {
            const start = startOf(g.date), now = Date.now();
            return (g.homeTeam === me.team || g.awayTeam === me.team) && !(g.homeScore && g.awayScore)
                && now >= start - OPEN_DAYS * DAY && now < start + (g.homeTeam === me.team ? 1.5 : 1) * DAY;
        });
        if (!open.length) return;
        const status = await window.ttLineups();
        open.forEach(g => paintButton(g, me, status[g.gameNumber]));
    };

    // ===== 管理員測試模式：每一場都能操作，資料跟正式的分開，訪客看不到 =====
    const testMode = () => sessionStorage.getItem('ttTest') === '1';
    const asTest = (game, team) => (game.test ? { test: true, team } : {});

    function paintTest(g) {
        const cell = document.querySelector(`tr[data-game="${g.gameNumber}"] .score-cell`);
        if (cell) cell.replaceChildren(el('button', { type: 'button', className: 'lineup-btn score-btn', textContent: '測試', onclick: e => { e.stopPropagation(); testMenu({ ...g, test: true }); } }));
    }

    function testMenu(game) {
        const overlay = el('div', { className: 'lineup-overlay' });
        const close = () => { overlay.remove(); document.body.style.overflow = ''; };
        const item = (text, go) => el('button', { type: 'button', textContent: text, onclick: () => { close(); go(); } });
        overlay.append(el('div', { className: 'lineup-box', role: 'dialog', ariaLabel: '測試' },
            el('div', { className: 'lineup-head' },
                el('button', { type: 'button', className: 'lineup-close', ariaLabel: '關閉', textContent: '✕', onclick: close }),
                el('b', { textContent: `測試 ${game.gameNumber}` }),
                el('span', { textContent: `${game.date}・${game.homeTeam} 對 ${game.awayTeam}` }),
                el('span', { className: 'lineup-other', textContent: '訪客看不到，也不會計入排名' })),
            el('div', { className: 'test-menu' },
                item(`主隊排陣（${game.homeTeam}）`, () => openEditor(game, { team: game.homeTeam })),
                item(`客隊排陣（${game.awayTeam}）`, () => openEditor(game, { team: game.awayTeam })),
                item('主場記分', () => openScoring(game)),
                item('訪客會看到的畫面', () => openPublished(game.gameNumber, true)),
                item('清除這場的測試資料', async () => {
                    const r = await api('/api/lineup', { action: 'clear', gameId: game.gameNumber, ...asTest(game, game.homeTeam) });
                    alert(r.status === 'success' ? '已清除' : r.message);
                }))));
        document.body.append(overlay);
        document.body.style.overflow = 'hidden';
    }

    function paintButton(game, me, st) {
        const row = document.querySelector(`tr[data-game="${game.gameNumber}"]`);
        const cell = row && row.querySelector('.score-cell');
        if (!cell) return;
        const side = game.homeTeam === me.team ? 'home' : 'away';
        const done = st && st[side], published = st && st.home && st.away;
        // 比賽日 21:05 截止排陣，管理員可以延長；GAS 也會擋
        const closed = Date.now() >= deadline(game.date, st);
        // 比賽日 20:00 起，主場改成記分（js/live.js）。主場還沒排陣又還沒開始記分，就多留一顆排陣
        if (side === 'home' && Date.now() >= startOf(game.date) + 20 * 3600000) {
            const late = !done && !(st && st.live) && !closed;
            cell.replaceChildren(
                ...(late ? [el('button', { type: 'button', className: 'lineup-btn', textContent: '排陣', onclick: e => { e.stopPropagation(); openEditor(game, me); } })] : []),
                el('button', { type: 'button', className: 'lineup-btn score-btn', textContent: '記分', onclick: e => { e.stopPropagation(); openScoring(game); } }));
            return;
        }
        if (st && st.live) return; // 客隊看 LIVE，由 live.js 顯示
        if (closed && !published) return;
        cell.replaceChildren(el('button', {
            type: 'button', className: `lineup-btn${done ? ' done' : ''}`,
            textContent: published ? '看排陣' : done ? '已排陣' : '排陣',
            onclick: e => { e.stopPropagation(); published ? openPublished(game.gameNumber) : openEditor(game, me); }
        }));
    }

    // Rating 用報名表填的（data/roster.json），例如 19.36、'BBB13 13.04'。
    // 只填等級的人回 0，改用等級算
    const formRating = v => Number((String(v == null ? '' : v).match(/\d+\.\d+/) || [0])[0]);

    /** { 暱稱: { level, rating, female } }，給 LineupRules.check 用 */
    function playerInfo(team, roster, ratings, full) {
        const info = {};
        roster.forEach(n => {
            const r = ((ratings.teams || {})[team] || {})[n] || {};
            const p = (((full.teams || {})[team] || {}).players || []).find(x => x.nick === n) || {};
            info[n] = { level: Number(r.level) || 0, rating: formRating(p.rating), female: p.gender === 'F' };
        });
        return info;
    }

    window.openPublished = openPublished;
    window.ttUI = { api, el, startOf, openPublished, playerInfo, isAdmin };
    function openPublished(gameId, test) {
        showMatchDetails(`game_result/${SEASONS[CURRENT_SEASON].resultDir}/g${gameId.slice(1)}.html${test ? '?test=1' : ''}`);
    }

    // ===== 排陣畫面 =====
    async function openEditor(game, me) {
        const overlay = el('div', { className: 'lineup-overlay' });
        const box = el('div', { className: 'lineup-box', role: 'dialog', ariaLabel: '排陣' }, el('p', { className: 'lineup-loading', textContent: '載入中...' }));
        overlay.append(box);
        document.body.append(overlay);
        document.body.style.overflow = 'hidden';
        const close = () => { overlay.remove(); document.body.style.overflow = ''; };

        const [saved, players, ratings, full] = await Promise.all([
            api('/api/lineup', { action: 'mine', gameId: game.gameNumber, ...asTest(game, me.team) }),
            fetch('data/player.json').then(r => r.json()),
            fetch('data/phoenix_ratings.json').then(r => r.json()),
            fetch('data/roster.json').then(r => r.json())
        ]).catch(() => [{ status: 'error', message: '載入失敗，請重新整理' }]);
        if (saved.status !== 'success') {
            box.replaceChildren(el('p', { className: 'lineup-loading', textContent: saved.message }), el('button', { type: 'button', className: 'lineup-save', textContent: '關閉', onclick: close }));
            return;
        }
        if (saved.published) { close(); if (!game.test) window.ttLineups(true); return openPublished(game.gameNumber, game.test); }

        const roster = players[me.team];
        const info = playerInfo(me.team, roster, ratings, full);

        // 沒存檔就關掉也不會白排：草稿留在這支手機
        const draftKey = `${game.test ? 'test:' : ''}lineup:${game.gameNumber}:${me.team}`;
        const empty = () => Array.from({ length: LineupRules.SETS }, () => []);
        let sets = empty(), isDraft = false, current = 0;
        try {
            const d = JSON.parse(localStorage.getItem(draftKey));
            if (Array.isArray(d) && d.length === LineupRules.SETS) { sets = d.map(x => x.filter(n => roster.includes(n))); isDraft = true; }
        } catch (e) { /* 草稿壞掉就不用 */ }
        if (!isDraft && saved.mine) sets = saved.mine.sets.map(x => x.filter(n => roster.includes(n))); // 改過名的選手要重選
        current = Math.max(0, sets.findIndex((x, i) => x.length < LineupRules.PLAYERS[i + 1]));

        const opponent = game.homeTeam === me.team ? game.awayTeam : game.homeTeam;
        const list = el('div', { className: 'lineup-list' });
        const notes = el('div', { className: 'lineup-notes', ariaLive: 'polite' });
        const save = el('button', { type: 'button', className: 'lineup-save' });
        box.replaceChildren(
            el('div', { className: 'lineup-head' },
                el('button', { type: 'button', className: 'lineup-close', ariaLabel: '關閉', textContent: '✕', onclick: close }),
                el('b', { textContent: me.team }),
                el('span', { textContent: `${game.gameNumber}・${game.date}・${game.homeTeam === me.team ? '主場' : '客場'}對 ${opponent}` }),
                el('span', { className: 'lineup-other', textContent: saved.otherReady ? '對手已排陣，你存檔後會立刻公開' : '對手還沒排陣' })),
            list, el('div', { className: 'lineup-foot' }, notes, save,
                ...(game.test ? [el('button', { type: 'button', className: 'score-back', textContent: '自動排滿（測試用）', onclick: () => {
                    let k = 0;
                    sets = sets.map((x, i) => Array.from({ length: LineupRules.PLAYERS[i + 1] }, () => roster[k++ % roster.length]));
                    current = -1;
                    changed();
                } })] : [])));

        const changed = () => {
            try { localStorage.setItem(draftKey, JSON.stringify(sets)); } catch (e) { /* 無痕模式沒有草稿 */ }
            isDraft = true;
            draw();
        };
        function toggle(i, name) {
            const need = LineupRules.PLAYERS[i + 1], at = sets[i].indexOf(name);
            if (at >= 0) sets[i].splice(at, 1);
            else if (need === 1) sets[i] = [name];
            else if (sets[i].length < need) sets[i].push(name);
            else return;
            // 這局剛排滿就跳到下一個還沒排滿的
            if (at < 0 && sets[i].length === need) {
                const next = sets.findIndex((x, k) => k > i && x.length < LineupRules.PLAYERS[k + 1]);
                if (next >= 0) current = next;
            }
            changed();
        }

        function draw() {
            const { warnings, errors, played } = LineupRules.check(sets, roster, info);
            const done = sets.filter((x, i) => x.length === LineupRules.PLAYERS[i + 1]).length;
            list.replaceChildren(...sets.map((names, i) => {
                const need = LineupRules.PLAYERS[i + 1], on = i === current;
                const row = el('div', { className: `lineup-set${on ? ' on' : ''}${names.length === need ? ' ok' : ''}` },
                    el('button', { type: 'button', className: 'lineup-row', ariaExpanded: String(on), onclick: () => { current = on ? -1 : i; draw(); } },
                        el('b', { textContent: `SET${i + 1}` }),
                        el('span', { className: 'lineup-type', textContent: TT_SET_TYPES[i + 1] }),
                        el('span', { className: 'lineup-names', textContent: names.join('、') || `選 ${need} 人` })));
                if (on) row.append(el('div', { className: 'lineup-picks' }, ...roster.map(n => {
                    const picked = names.includes(n), count = (played[n] || []).length;
                    return el('button', {
                        type: 'button', className: `lineup-pick${picked ? ' picked' : ''}`, ariaPressed: String(picked),
                        disabled: !picked && ((need > 1 && names.length >= need) || count >= 8),
                        onclick: () => toggle(i, n)
                    }, el('span', { textContent: n }), el('small', { textContent: `Lv${info[n].level || '?'}・${count} 局` }));
                })));
                return row;
            }));
            const over = errors.filter(e => /最多/.test(e));
            notes.replaceChildren(...[...over, ...warnings].map(t => el('p', { textContent: `⚠ ${t}` })));
            save.textContent = done < LineupRules.SETS ? `已排 ${done}／${LineupRules.SETS} 局` : '存檔';
            save.disabled = errors.length > 0;
            save.onclick = () => submit(warnings);
            const active = list.querySelector('.lineup-set.on');
            if (active) active.scrollIntoView({ block: 'nearest' });
        }

        async function submit(warnings, confirmPublish) {
            const publish = confirmPublish || saved.otherReady;
            const text = [
                ...(warnings.length ? ['請再確認：', ...warnings, ''] : []),
                publish ? '對手已經排好，存檔後會立刻公開，而且不能再改。確定存檔？' : '存檔後，在對手排好之前都還可以改。確定存檔？'
            ].join('\n');
            if (!confirm(text)) return;
            save.disabled = true;
            save.textContent = '存檔中...';
            const r = await api('/api/lineup', { action: 'save', gameId: game.gameNumber, sets, confirmPublish: !!publish, ...asTest(game, me.team) });
            if (r.status === 'confirm') { draw(); return submit([], true); } // 編輯時對手剛好存檔
            if (r.status !== 'success') { draw(); return alert(r.message); }
            try { localStorage.removeItem(draftKey); } catch (e) { /* 沒有草稿 */ }
            close();
            // 公開狀態有 20 秒快取，這裡直接用剛存的結果更新按鈕
            const side = game.homeTeam === me.team ? 'home' : 'away';
            if (!game.test) paintButton(game, me, { [side]: true, [side === 'home' ? 'away' : 'home']: r.published });
            alert(r.published ? '已存檔，雙方排陣公開了。' : '已存檔。對手排好後會自動公開。');
        }
        draw();
    }
})();
