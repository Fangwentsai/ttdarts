/**
 * Vercel API Route: 管理員修改正式賽果
 *
 *   POST { action: 'get', gameId }                          → { live, version }，格式跟記分一樣
 *   POST { action: 'save', gameId, version, sets, awards }  → 整場重寫，排名和個人戰績跟著重算
 *
 * 身分由 GAS 檢查（member.admin）。隊伍、日期不能改。
 */
const { readSession } = require('./_lib/session');
const { callGas } = require('./_lib/gas');
const { PLAYERS, SETS } = require('../js/lineup-rules');
const roster = require('../data/player.json');

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });
const SIDES = ['home', 'away'];
const KEYS = ['tb', 'hat', 'wh', 'bed'];

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
    if (!process.env.GAS_URL || !process.env.GAS_SECRET) return fail(res, 500, '伺服器尚未設定完成');
    const user = readSession(req);
    if (!user) return fail(res, 401, '請先用 LINE 登入');
    const { action, gameId, version, sets, awards } = req.body || {};
    if (!/^G\d{1,3}$/.test(gameId || '')) return fail(res, 400, '場次格式錯誤');
    if (action !== 'get' && action !== 'save') return fail(res, 400, '不支援的動作');

    const { httpStatus, result: old } = await callGas({ action: 'resultGet', captain: user.sub, gameId });
    if (action === 'get' || old.status !== 'success') return res.status(httpStatus).json(old);

    if (!Array.isArray(sets) || sets.length !== SETS) return fail(res, 400, '必須有 15 局');
    const clean = { home: {}, away: {} };
    for (const [i, s] of sets.entries()) {
        const before = old.live.sets[i], n = `SET${i + 1}`;
        if (!s || s.set !== i + 1 || !SIDES.includes(s.winner)) return fail(res, 400, `${n} 沒有勝方`);
        for (const side of SIDES) {
            const names = s[side];
            if (!Array.isArray(names) || names.some(x => typeof x !== 'string')) return fail(res, 400, `${n} 選手格式錯誤`);
            // 沒動過的局原樣保留；有改的要在名單上、人數要對。這場原本就有的名字也算數（可能改過名）
            if (names.join('、') === before[side].join('、')) continue;
            const known = [...(roster[old.live[side]] || []), ...old.live.sets.flatMap(x => x[side])];
            if (names.length !== PLAYERS[i + 1]) return fail(res, 400, `${n} 需要 ${PLAYERS[i + 1]} 人`);
            if (new Set(names).size !== names.length) return fail(res, 400, `${n} 有人重複`);
            if (names.some(x => !known.includes(x))) return fail(res, 400, `${n} 有選手不在名單上`);
        }
    }
    for (const side of SIDES) {
        for (const [name, a] of Object.entries((awards || {})[side] || {})) {
            const row = Object.fromEntries(KEYS.map(k => [k, Math.min(Math.max(parseInt((a || {})[k], 10) || 0, 0), 99)]));
            if (KEYS.some(k => row[k])) clean[side][name] = row;
        }
    }
    const saved = await callGas({
        action: 'resultSave', captain: user.sub, gameId, version, awards: clean,
        sets: sets.map(({ set, home, away, winner }) => ({ set, home, away, winner }))
    });
    return res.status(saved.httpStatus).json(saved.result);
};
