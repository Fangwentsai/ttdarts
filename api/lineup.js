/**
 * Vercel API Route: 賽前排陣
 *
 *   GET                                → 公開狀態 { games: { G13: { home, away, sets? } } }
 *                                        home/away 是「存好了沒」；兩隊都存好才會有 sets
 *                                        比賽中多 live: true，sets 帶每局 winner
 *   POST { action: 'mine', gameId }    → 隊長看自己隊存過的排陣
 *   POST { action: 'save', gameId, sets, confirmPublish } → 存排陣
 *
 * 還沒公開的排陣只存在 GAS 指令碼屬性，不寫進試算表（試算表是公開的）。
 * 隊伍、場次、開放時間、能不能再改，都由 GAS 在鎖裡檢查。
 */
const { readSession } = require('./_lib/session');
const { callGas } = require('./_lib/gas');
const { check } = require('../js/lineup-rules');
const roster = require('../data/player.json');

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!process.env.GAS_URL || !process.env.GAS_SECRET) return fail(res, 500, '伺服器尚未設定完成');

    if (req.method === 'GET') {
        const { httpStatus, result } = await callGas({ action: 'lineupPublic' });
        // 只快取成功的結果，擋住大量訪客同時打到 GAS
        if (result.status === 'success') res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=25');
        return res.status(httpStatus).json(result);
    }
    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');

    const user = readSession(req);
    if (!user) return fail(res, 401, '請先用 LINE 登入');
    const { action, gameId, sets, confirmPublish } = req.body || {};
    if (!/^G\d{1,3}$/.test(gameId || '')) return fail(res, 400, '場次格式錯誤');

    if (action === 'mine') {
        const { httpStatus, result } = await callGas({ action: 'lineupMine', captain: user.sub, gameId });
        return res.status(httpStatus).json(result);
    }
    if (action !== 'save') return fail(res, 400, '不支援的動作');

    const { result: me } = await callGas({ action: 'captainStatus', sub: user.sub });
    if (me.status !== 'success') return fail(res, 502, me.message);
    if (!me.member || me.member.status !== 'approved') return fail(res, 403, '你的隊長權限還沒核准');
    const { errors } = check(sets, roster[me.member.team] || []);
    if (errors.length) return fail(res, 400, errors.join('\n'));

    const { httpStatus, result } = await callGas({
        action: 'lineupSave', captain: user.sub, team: me.member.team, gameId, sets, confirmPublish: confirmPublish === true
    });
    return res.status(httpStatus).json(result);
};
