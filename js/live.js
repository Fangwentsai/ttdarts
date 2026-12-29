/**
 * 比賽當晚的 LIVE
 *   - 主場隊長、副隊長：記分畫面（點勝方就存檔、臨時換人、隨時記特殊獎、最後送出）
 *   - 管理員：修改正式賽果（openScoring 的 game.edit），改完按儲存才會寫入
 *   - 訪客：首頁賽程卡和賽程頁顯示 LIVE 與比分，每 20 秒更新
 * 依賴 js/lineup.js 的 ttUI、ttLineups。
 */
(function () {
    'use strict';
    const { api, el, startOf, openPublished } = window.ttUI;
    const POLL_MS = 20000, HOUR = 3600000;
    const SIDES = ['home', 'away'];
    const wins = (sets, side) => sets.filter(s => s.winner === side).length;

    // ===== 訪客：LIVE 標示 =====
    let liveIds = [];

    function paint(games) {
        const now = Object.keys(games).filter(id => games[id].live);
        now.forEach(id => {
            const { sets } = games[id], score = `${wins(sets, 'home')} : ${wins(sets, 'away')}`;
            document.querySelectorAll(`.match[data-game="${id}"]`).forEach(m => {
                m.querySelector('.match-venue').replaceChildren(el('b', { className: 'live-tag', textContent: 'LIVE' }), el('span', { textContent: score }));
                m.querySelector('.vs').replaceChildren(); // 沒有店名的場次會有 vs 字樣，讓位給 LIVE
            });
            const cell = document.querySelector(`tr[data-game="${id}"] .score-cell`);
            // 主場隊長的「記分」按鈕留著，不要換成 LIVE
            if (cell && !cell.querySelector('.score-btn')) {
                cell.replaceChildren(el('button', { type: 'button', className: 'live-btn', onclick: e => { e.stopPropagation(); openPublished(id); } },
                    el('b', { className: 'live-tag', textContent: 'LIVE' }), el('span', { textContent: score })));
            }
        });
        const ended = liveIds.some(id => !now.includes(id));
        liveIds = now;
        // 打完了：首頁重抓賽程，換成正式比分
        if (ended && document.getElementById('upcomingMatchesContent')) loadMatches();
    }

    /** 畫面上有今晚的比賽才需要更新；切到別的 App 或分頁就停 */
    function shouldPoll() {
        if (document.visibilityState !== 'visible') return false;
        if (liveIds.length) return true;
        return [...document.querySelectorAll('[data-game][data-date]')].some(n => {
            const h = (Date.now() - startOf(n.dataset.date)) / HOUR;
            return h >= 20 && h < 30;
        });
    }
    const refresh = async () => paint(await window.ttLineups(true));
    setInterval(() => { if (shouldPoll()) refresh(); }, POLL_MS);
    document.addEventListener('visibilitychange', () => { if (shouldPoll()) refresh(); });
    /** main.js 畫完賽程卡或賽程表後呼叫 */
    window.initLive = async () => paint(await window.ttLineups());

    // ===== 主場：記分畫面 =====
    window.openScoring = async function (game, onClose) {
        const overlay = el('div', { className: 'lineup-overlay' });
        const box = el('div', { className: 'lineup-box', role: 'dialog', ariaLabel: '記分' }, el('p', { className: 'lineup-loading', textContent: '載入中...' }));
        overlay.append(box);
        document.body.append(overlay);
        document.body.style.overflow = 'hidden';
        const edit = !!game.edit;
        let dirty = false, version = null;
        const warnUnload = e => { e.preventDefault(); e.returnValue = ''; }; // 關分頁、重新整理：瀏覽器自己的提醒
        const close = () => { overlay.remove(); document.body.style.overflow = ''; window.removeEventListener('beforeunload', warnUnload); if (onClose) onClose(); };
        const call = body => api(edit ? '/api/result' : '/api/live', { gameId: game.gameNumber, ...body, ...(game.test ? { test: true, team: game.homeTeam } : {}) });

        const [got, players, ratings, full] = await Promise.all([
            call({ action: 'get' }),
            fetch('data/player.json').then(r => r.json()),
            fetch('data/phoenix_ratings.json').then(r => r.json()),
            fetch('data/roster.json').then(r => r.json())
        ]).catch(() => [{ status: 'error', message: '載入失敗，請重新整理' }]);
        if (got.status !== 'success') {
            box.replaceChildren(el('p', { className: 'lineup-loading', textContent: got.message }), el('button', { type: 'button', className: 'lineup-save', textContent: '關閉', onclick: close }));
            return;
        }

        version = got.version;
        let live = got.live, swap = null, minus = false, saving = 0, queue = Promise.resolve();
        const KEYS = [['tb', '三黑'], ['hat', 'HAT'], ['wh', '白馬'], ['bed', '床']];
        const team = { home: live.home, away: live.away };
        const info = {};
        SIDES.forEach(s => { info[s] = window.ttUI.playerInfo(team[s], players[team[s]], ratings, full); });

        const score = el('b', { className: 'score-now' }), note = el('span', { className: 'score-note', ariaLive: 'polite' });
        const setsBox = el('div'), awardsBox = el('div', { className: 'award-box' });
        const body = el('div', { className: 'lineup-list' }, setsBox, awardsBox), foot = el('div', { className: 'lineup-foot' });
        const tabs = Object.fromEntries([['sets', '正式比賽'], ['awards', '特殊獎']].map(([k, textContent]) => [k, el('button', { type: 'button', textContent, onclick: () => jump(k) })]));
        box.replaceChildren(
            el('div', { className: 'lineup-head score-head' },
                el('button', { type: 'button', className: 'lineup-close', ariaLabel: '關閉', textContent: '✕', onclick: () => (dirty ? askLeave() : close()) }),
                el('div', { className: 'score-line' }, el('span', { textContent: team.home }), score, el('span', { textContent: team.away })), note,
                ...(game.test ? [el('span', { className: 'score-note', textContent: '測試中，訪客看不到' })] : [])),
            el('nav', { className: 'score-tabs', ariaLabel: '快速切換' }, ...Object.values(tabs)), body, foot);

        /** 先改畫面再存檔；一筆一筆照順序存，失敗就還原成伺服器上的狀態 */
        function save(change, apply) {
            apply();
            if (edit) { // 修改賽果：先只改畫面，按儲存才送出
                if (!dirty) window.addEventListener('beforeunload', warnUnload);
                dirty = true;
                return draw();
            }
            saving++;
            draw();
            queue = queue.then(async () => {
                const r = await call(change);
                saving--;
                if (r.status === 'success') {
                    if (!saving) live = r.live;
                } else {
                    alert(`沒有存到：${r.message}`);
                    const again = await call({ action: 'get' });
                    if (again.status === 'success') live = again.live;
                }
                draw();
            });
            return queue;
        }

        function pickWinner(s, side) {
            const need = LineupRules.PLAYERS[s.set];
            if (s.home.length !== need || s.away.length !== need) return alert(`SET${s.set} 還沒填好雙方選手，先按「換人」填上`);
            const next = s.winner === side ? null : side;
            if (edit && !next) return; // 正式賽果每局都要有勝方
            if (!edit && s.winner && !confirm(next ? `SET${s.set} 改成 ${team[side]} 勝？` : `清掉 SET${s.set} 的勝負？`)) return;
            save({ action: 'winner', set: s.set, winner: next }, () => { s.winner = next; });
        }

        function swapPanel(s) {
            const need = LineupRules.PLAYERS[s.set], { side } = swap;
            const others = live.sets.filter(x => x !== s);
            const count = n => others.filter(x => x[side].includes(n)).length;
            const ready = swap.names.length === need && swap.names.join() !== s[side].join();
            const done = () => {
                const sets = live.sets.map(x => (x === s ? swap.names : x[side]));
                const warnings = LineupRules.check(sets, players[team[side]], info[side]).warnings
                    .filter(w => w.startsWith(`SET${s.set} `) || swap.names.some(n => w.startsWith(`${n}（`)));
                if (warnings.length && !confirm(['請再確認：', ...warnings, '', '確定換人？'].join('\n'))) return;
                const names = [...swap.names];
                swap = null;
                save({ action: 'swap', set: s.set, side, names }, () => { s[side] = names; });
            };
            return el('div', { className: 'swap-panel' },
                el('div', { className: 'swap-tabs' }, ...SIDES.map(x => el('button', {
                    type: 'button', className: x === side ? 'on' : '', ariaPressed: String(x === side), textContent: team[x],
                    onclick: () => { swap = { set: s.set, side: x, names: [...s[x]] }; draw(); }
                }))),
                el('div', { className: 'lineup-picks' }, ...[...new Set([...players[team[side]], ...s[side], ...swap.names])].map(n => {
                    const picked = swap.names.includes(n);
                    return el('button', {
                        type: 'button', className: `lineup-pick${picked ? ' picked' : ''}`, ariaPressed: String(picked),
                        disabled: !picked && ((need > 1 && swap.names.length >= need) || count(n) >= 8),
                        onclick: () => {
                            if (picked) swap.names = swap.names.filter(x => x !== n);
                            else swap.names = need === 1 ? [n] : [...swap.names, n];
                            draw();
                        }
                    }, el('span', { textContent: n }), el('small', { textContent: `Lv${(info[side][n] || {}).level || '?'}・${count(n) + (picked ? 1 : 0)} 局` }));
                })),
                el('div', { className: 'swap-acts' },
                    el('button', { type: 'button', textContent: '取消', onclick: () => { swap = null; draw(); } }),
                    el('button', { type: 'button', className: 'ok', disabled: !ready, textContent: swap.names.length < need ? `還要選 ${need - swap.names.length} 人` : '確定換人', onclick: done })));
        }

        function draw() {
            const played = live.sets.filter(s => s.winner).length;
            score.textContent = `${wins(live.sets, 'home')} : ${wins(live.sets, 'away')}`;
            note.textContent = edit ? (dirty ? '有修改，還沒儲存' : '修改賽果：點勝方、換人、改特殊獎，最後按儲存') : saving ? '存檔中...' : live.started ? 'LIVE 中，點勝方就會存檔' : '點第一局的勝方，網站就會開始顯示 LIVE';
            setsBox.replaceChildren(...live.sets.map(s => {
                const on = swap && swap.set === s.set;
                return el('div', { className: 'score-set' },
                    el('div', { className: 'score-set-head' }, el('b', { textContent: `SET${s.set}` }), el('span', { textContent: TT_SET_TYPES[s.set] }),
                        el('button', { type: 'button', className: 'swap-btn', textContent: '換人', onclick: () => { swap = on ? null : { set: s.set, side: 'home', names: [...s.home] }; draw(); } })),
                    el('div', { className: 'score-sides' }, ...SIDES.map(side => el('button', {
                        type: 'button', className: `score-side${s.winner === side ? ' win' : s.winner ? ' lose' : ''}`, ariaPressed: String(s.winner === side),
                        onclick: () => pickWinner(s, side)
                    }, el('span', { textContent: s[side].join('、') || '還沒填' }), ...(s.winner === side ? [el('small', { textContent: '勝' })] : [])))),
                    ...(on ? [swapPanel(s)] : []));
            }));
            drawAwards();
            if (edit) {
                foot.replaceChildren(el('button', { type: 'button', className: 'lineup-save', disabled: !dirty || saving > 0, textContent: saving ? '儲存中...' : '儲存修改', onclick: saveResult }));
                return;
            }
            const done = played === LineupRules.SETS;
            const send = el('button', {
                type: 'button', className: 'lineup-save', disabled: !done || saving > 0,
                textContent: done ? '核對後送出正式賽果' : `已記 ${played}／${LineupRules.SETS} 局`, onclick: () => finish(send)
            });
            foot.replaceChildren(send);
        }

        // ===== 特殊獎：比賽中隨時點，點一下就存 =====
        function drawAwards() {
            const add = minus ? -1 : 1;
            awardsBox.replaceChildren(el('div', { className: 'award-bar' },
                el('b', { textContent: '特殊獎' }), el('span', { textContent: minus ? '點要扣掉的那一格' : edit ? '點一下加一次' : '點一下加一次，馬上存檔' }),
                el('button', { type: 'button', className: `swap-btn${minus ? ' on' : ''}`, ariaPressed: String(minus), textContent: minus ? '取消' : '扣一次', onclick: () => { minus = !minus; draw(); } })),
            ...SIDES.map(side => {
                const got = live.awards[side];
                const names = [...new Set([...live.sets.flatMap(s => s[side]), ...Object.keys(got)])];
                if (!names.length) return el('p', { className: 'award-empty', textContent: `${team[side]} 還沒有選手，先回到記分按「換人」填上` });
                return el('table', { className: `award-table${minus ? ' minus' : ''}` },
                    el('thead', {}, el('tr', {}, el('th', { textContent: team[side] }), ...KEYS.map(k => el('th', { textContent: k[1] })))),
                    el('tbody', {}, ...names.map(n => el('tr', {}, el('th', { textContent: n }), ...KEYS.map(([k, label]) => {
                        const times = (got[n] || {})[k] || 0;
                        return el('td', {}, el('button', {
                            type: 'button', className: times ? 'has' : '', disabled: minus && !times,
                            ariaLabel: `${n} ${label} ${times} 次，${minus ? '扣' : '加'}一次`, textContent: times || (minus ? '' : '+'),
                            onclick: () => {
                                minus = false;
                                save({ action: 'award', side, name: n, award: k, add }, () => { (got[n] = got[n] || {})[k] = times + add; });
                            }
                        }));
                    })))));
            }));
        }

        /** 看特殊獎、送出前先拿伺服器上最新的，副隊長可能也在記 */
        async function reload() {
            await queue;
            const r = await call({ action: 'get' });
            if (r.status === 'success' && !saving) live = r.live;
            return r;
        }
        // ===== 錨點：正式比賽跳到第一個還沒記的局，特殊獎跳到表格 =====
        function jump(to) {
            const next = live.sets.findIndex(s => !s.winner);
            const target = to === 'awards' ? awardsBox : setsBox.children[Math.max(next, 0)];
            body.scrollTop += target.getBoundingClientRect().top - body.getBoundingClientRect().top;
            mark();
            if (to === 'awards' && !edit) reload().then(draw);
        }
        function mark() {
            const inAwards = awardsBox.getBoundingClientRect().top - body.getBoundingClientRect().top < body.clientHeight / 2;
            Object.entries(tabs).forEach(([k, b]) => {
                const on = (k === 'awards') === inAwards;
                b.classList.toggle('on', on);
                b.setAttribute('aria-current', String(on));
            });
        }
        body.addEventListener('scroll', mark, { passive: true });

        // ===== 修改賽果：整場一次存 =====
        async function saveResult() {
            if (saving) return;
            saving = 1;
            swap = null;
            draw();
            const r = await call({ action: 'save', version, sets: live.sets, awards: live.awards });
            saving = 0;
            if (r.status !== 'success') {
                draw();
                return alert(`沒有存到：${r.message}`);
            }
            close();
            alert('已儲存，賽果和排名都更新了。');
            location.reload();
        }
        /** 還沒存就要離開：儲存、不儲存、留下來繼續改 */
        function askLeave() {
            if (saving || box.querySelector('.leave-ask')) return;
            const ask = el('div', { className: 'leave-ask', role: 'alertdialog', ariaLabel: '尚未存檔' });
            const btn = (textContent, className, go) => el('button', { type: 'button', className, textContent, onclick: () => { ask.remove(); if (go) go(); } });
            ask.append(el('div', {},
                el('p', { textContent: '尚未存檔，是否需要儲存？' }),
                btn('儲存', 'ok', saveResult), btn('不儲存，直接離開', '', close), btn('繼續修改', '')));
            box.append(ask);
            ask.querySelector('button').focus();
        }

        async function finish(btn) {
            btn.disabled = true;
            btn.textContent = '核對中...';
            const latest = await reload();
            draw();
            if (latest.status !== 'success') return alert(latest.message);
            const lines = SIDES.flatMap(side => Object.entries(live.awards[side]).map(([n, a]) => `${n}：${KEYS.filter(([k]) => a[k]).map(([k, l]) => `${l} ${a[k]}`).join('、')}`));
            if (!confirm(`${team.home} ${wins(live.sets, 'home')} : ${wins(live.sets, 'away')} ${team.away}\n\n特殊獎：${lines.length ? `\n${lines.join('\n')}` : '無'}\n\n送出後會計入排名，要更正請聯絡主辦。確定送出？${game.test ? '\n（測試：不會真的寫入）' : ''}`)) return;
            foot.querySelectorAll('button').forEach(b => { b.disabled = true; });
            const r = await call({ action: 'finish' });
            if (r.status !== 'success') {
                draw();
                return alert(r.message);
            }
            alert(game.test ? '測試完成，沒有寫入賽果，這場的測試資料也清掉了。' : '已送出，正式賽果和排名都更新了。');
            location.reload();
        }

        draw();
        jump('sets'); // 從第一個還沒記的局開始
    };

    /** 賽果頁（彈窗 iframe）畫完後呼叫：管理員在最上面多一顆「修改對戰結果」 */
    window.ttResultAdmin = async function (root, gameId) {
        if (!(await window.ttUI.isAdmin()) || !root.isConnected || root.querySelector('.tt-edit')) return;
        const btn = root.ownerDocument.createElement('button');
        Object.assign(btn, { type: 'button', className: 'tt-edit', textContent: '修改對戰結果', onclick: () => openScoring({ gameNumber: gameId, edit: true }) });
        root.prepend(btn);
    };
})();
