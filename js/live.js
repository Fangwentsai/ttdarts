/**
 * 比賽當晚的 LIVE
 *   - 主場隊長、副隊長：記分畫面（點勝方就存檔、臨時換人、最後填特殊獎送出）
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
        const close = () => { overlay.remove(); document.body.style.overflow = ''; if (onClose) onClose(); };
        const call = body => api('/api/live', { gameId: game.gameNumber, ...body, ...(game.test ? { test: true, team: game.homeTeam } : {}) });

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

        let live = got.live, swap = null, saving = 0, queue = Promise.resolve();
        const team = { home: live.home, away: live.away };
        const info = {};
        SIDES.forEach(s => { info[s] = window.ttUI.playerInfo(team[s], players[team[s]], ratings, full); });

        const score = el('b', { className: 'score-now' }), note = el('span', { className: 'score-note', ariaLive: 'polite' });
        const body = el('div', { className: 'lineup-list' }), foot = el('div', { className: 'lineup-foot' });
        box.replaceChildren(
            el('div', { className: 'lineup-head score-head' },
                el('button', { type: 'button', className: 'lineup-close', ariaLabel: '關閉', textContent: '✕', onclick: close }),
                el('div', { className: 'score-line' }, el('span', { textContent: team.home }), score, el('span', { textContent: team.away })), note,
                ...(game.test ? [el('span', { className: 'score-note', textContent: '測試中，訪客看不到' })] : [])),
            body, foot);

        /** 先改畫面再存檔；一筆一筆照順序存，失敗就還原成伺服器上的狀態 */
        function save(change, apply) {
            apply();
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
            if (s.winner && !confirm(next ? `SET${s.set} 改成 ${team[side]} 勝？` : `清掉 SET${s.set} 的勝負？`)) return;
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
                el('div', { className: 'lineup-picks' }, ...players[team[side]].map(n => {
                    const picked = swap.names.includes(n);
                    return el('button', {
                        type: 'button', className: `lineup-pick${picked ? ' picked' : ''}`, ariaPressed: String(picked),
                        disabled: !picked && ((need > 1 && swap.names.length >= need) || count(n) >= 8),
                        onclick: () => {
                            if (picked) swap.names = swap.names.filter(x => x !== n);
                            else swap.names = need === 1 ? [n] : [...swap.names, n];
                            draw();
                        }
                    }, el('span', { textContent: n }), el('small', { textContent: `Lv${info[side][n].level || '?'}・${count(n) + (picked ? 1 : 0)} 局` }));
                })),
                el('div', { className: 'swap-acts' },
                    el('button', { type: 'button', textContent: '取消', onclick: () => { swap = null; draw(); } }),
                    el('button', { type: 'button', className: 'ok', disabled: !ready, textContent: swap.names.length < need ? `還要選 ${need - swap.names.length} 人` : '確定換人', onclick: done })));
        }

        function draw() {
            if (awarding) return;
            const played = live.sets.filter(s => s.winner).length;
            score.textContent = `${wins(live.sets, 'home')} : ${wins(live.sets, 'away')}`;
            note.textContent = saving ? '存檔中...' : live.started ? 'LIVE 中，點勝方就會存檔' : '點第一局的勝方，網站就會開始顯示 LIVE';
            body.replaceChildren(...live.sets.map(s => {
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
            foot.replaceChildren(el('button', {
                type: 'button', className: 'lineup-save', disabled: played < LineupRules.SETS || saving > 0,
                textContent: played < LineupRules.SETS ? `已記 ${played}／${LineupRules.SETS} 局` : '下一步：填特殊獎', onclick: drawAwards
            }));
        }

        // ===== 特殊獎 =====
        let awarding = false;
        const awards = {};
        const KEYS = [['tb', '三黑'], ['hat', 'HAT'], ['wh', '白馬'], ['bed', '床']];
        function drawAwards() {
            awarding = true;
            note.textContent = '填每個人的次數，沒有就留空';
            body.replaceChildren(...SIDES.map(side => {
                const names = [...new Set(live.sets.flatMap(s => s[side]))];
                return el('table', { className: 'award-table' },
                    el('thead', {}, el('tr', {}, el('th', { textContent: team[side] }), ...KEYS.map(k => el('th', { textContent: k[1] })))),
                    el('tbody', {}, ...names.map(n => {
                        const a = awards[`${side}|${n}`] || (awards[`${side}|${n}`] = { side, name: n });
                        return el('tr', {}, el('th', { textContent: n }), ...KEYS.map(([k, label]) => el('td', {}, el('input', {
                            type: 'text', inputMode: 'numeric', maxLength: 2, value: a[k] || '', ariaLabel: `${n} ${label}`,
                            oninput: e => { e.target.value = e.target.value.replace(/\D/g, ''); a[k] = Number(e.target.value) || 0; }
                        }))));
                    })));
            }));
            body.scrollTop = 0;
            const send = el('button', { type: 'button', className: 'lineup-save', textContent: '送出正式賽果', onclick: () => finish(send) });
            foot.replaceChildren(send, el('button', { type: 'button', className: 'score-back', textContent: '回到記分', onclick: () => { awarding = false; draw(); } }));
        }

        async function finish(btn) {
            const rows = side => Object.values(awards).filter(a => a.side === side && KEYS.some(([k]) => a[k]) && live.sets.some(s => s[side].includes(a.name)))
                .map(a => ({ name: a.name, tb: a.tb || 0, hat: a.hat || 0, wh: a.wh || 0, bed: a.bed || 0 }));
            const list = { home: rows('home'), away: rows('away') };
            const lines = [...list.home, ...list.away].map(a => `${a.name}：${KEYS.filter(([k]) => a[k]).map(([k, l]) => `${l} ${a[k]}`).join('、')}`);
            if (!confirm(`${team.home} ${wins(live.sets, 'home')} : ${wins(live.sets, 'away')} ${team.away}\n\n特殊獎：${lines.length ? `\n${lines.join('\n')}` : '無'}\n\n送出後會計入排名，要更正請聯絡主辦。確定送出？${game.test ? '\n（測試：不會真的寫入）' : ''}`)) return;
            btn.disabled = true;
            btn.textContent = '送出中...';
            const r = await call({ action: 'finish', awards: list });
            if (r.status !== 'success') {
                btn.disabled = false;
                btn.textContent = '送出正式賽果';
                return alert(r.message);
            }
            alert(game.test ? '測試完成，沒有寫入賽果，這場的測試資料也清掉了。' : '已送出，正式賽果和排名都更新了。');
            location.reload();
        }

        // 從第一個還沒記的局開始
        draw();
        const first = live.sets.findIndex(s => !s.winner);
        if (first > 0 && body.children[first]) body.children[first].scrollIntoView({ block: 'start' });
    };
})();
