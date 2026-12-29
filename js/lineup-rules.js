/**
 * 條通排陣規則（見 pages/rule.html）。前端排陣畫面和 api/lineup.js 共用同一份。
 *
 * errors   一定不能存：人數不對、同一局重複、不在名單、超過 8 局
 * warnings 跟等級或 Rating 有關：Rating 是報名時填的，可能已經變動，只提醒、不擋
 */
(function (root) {
    const PLAYERS = { 1: 1, 2: 1, 3: 2, 4: 1, 5: 1, 6: 2, 7: 4, 8: 1, 9: 2, 10: 2, 11: 1, 12: 1, 13: 2, 14: 2, 15: 4 };
    const RATING_CAP = { 1: 11.99, 4: 11.99, 6: 23.99, 9: 23.99, 11: 11.99, 14: 23.99 }; // 雙人是兩人相加
    const LADIES_SET = 4;   // 女子賽；排女生就不受 11.99 限制
    const MAX_SETS = 8, HIGH_LEVEL = 14, HIGH_MAX_SETS = 5, SETS = 15;
    const CLOSE_TIME = '21:05';   // 比賽日幾點截止排陣（台北時間）
    const CLOSE_MS = CLOSE_TIME.split(':').reduce((h, m) => h * 60 + Number(m), 0) * 60000;

    /**
     * sets: [[暱稱...] × 15]；roster: 該隊暱稱陣列
     * info: { 暱稱: { level, rating, female } }，沒有就不檢查等級類規則
     */
    function check(sets, roster, info = {}) {
        const errors = [], warnings = [], played = {};
        if (!Array.isArray(sets) || sets.length !== SETS) return { errors: ['必須排滿 15 局'], warnings, played };
        sets.forEach((names, i) => {
            const set = i + 1;
            if (!Array.isArray(names) || names.length !== PLAYERS[set]) errors.push(`SET${set} 需要 ${PLAYERS[set]} 人`);
            if (!Array.isArray(names)) return;
            if (new Set(names).size !== names.length) errors.push(`SET${set} 有人重複`);
            names.forEach(n => {
                if (!roster.includes(n)) errors.push(`SET${set} 有人不在名單上`);
                else (played[n] = played[n] || []).push(set);
            });
            const cap = RATING_CAP[set];
            const people = names.map(n => info[n] || {});
            if (cap && names.length === PLAYERS[set] && !(set === LADIES_SET && people.every(p => p.female))) {
                // 沒有 Rating 就用等級算：19 級至少是 19.00，超過上限就一定超過
                const guess = people.some(p => !Number(p.rating) && p.level);
                const sum = people.reduce((s, p) => s + (Number(p.rating) || Number(p.level) || 0), 0);
                if (sum > cap + 0.001) warnings.push(`SET${set} Rating ${names.length > 1 ? '合計 ' : ''}${guess ? '至少 ' : ''}${sum.toFixed(2)}，上限 ${cap}${guess ? '（沒有 Rating 的人用等級算）' : ''}`);
            }
        });
        Object.keys(played).forEach(n => {
            const list = played[n];
            if (list.length > MAX_SETS) errors.push(`${n} 排了 ${list.length} 局，最多 ${MAX_SETS} 局`);
            if ((info[n] || {}).level >= HIGH_LEVEL) {
                if (list.length > HIGH_MAX_SETS) warnings.push(`${n}（${info[n].level} 級）排了 ${list.length} 局，14 級以上最多 ${HIGH_MAX_SETS} 局`);
                for (let b = 0; b < SETS; b += 3) {
                    if (list.filter(s => s > b && s <= b + 3).length > 1) warnings.push(`${n}（${info[n].level} 級）SET${b + 1}–${b + 3} 排了超過 1 局`);
                }
            }
        });
        return { errors, warnings, played };
    }

    const api = { check, PLAYERS, RATING_CAP, SETS, CLOSE_TIME, CLOSE_MS };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.LineupRules = api;
})(this);
