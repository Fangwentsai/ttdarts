/**
 * Vercel API Route: 比賽當晚記分（主場隊長、副隊長）
 *
 *   POST { action: 'get', gameId }                      → 目前記到哪裡
 *   POST { action: 'winner', gameId, set, winner }      → 點勝方（null 是清掉）
 *   POST { action: 'swap', gameId, set, side, names }   → 臨時換人
 *   POST { action: 'award', gameId, side, name, award, add } → 特殊獎加一或減一（tb、hat、wh、bed）
 *   POST { action: 'finish', gameId }                   → 寫成正式賽果（舊版網頁會帶 awards）
 *
 * 訪客看的 LIVE 走 GET /api/lineup。身分、主場、時間由 GAS 在鎖裡檢查。
 */
const { readSession } = require('./_lib/session');
const { callGas } = require('./_lib/gas');
const roster = require('../data/player.json');

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });
const SIDES = ['home', 'away'];

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
    if (!process.env.GAS_URL || !process.env.GAS_SECRET) return fail(res, 500, '伺服器尚未設定完成');
    const user = readSession(req);
    if (!user) return fail(res, 401, '請先用 LINE 登入');

    const { action, gameId, set, winner, side, names, name, award, add, awards, test, team } = req.body || {};
    if (!/^G\d{1,3}$/.test(gameId || '')) return fail(res, 400, '場次格式錯誤');
    const base = { captain: user.sub, gameId, ...(test === true ? { test: true, team } : {}) }; // 管理員測試模式，GAS 會檢查
    let payload;

    if (action === 'get') {
        payload = { ...base, action: 'liveGet' };
    } else if (action === 'winner' || action === 'swap') {
        if (!Number.isInteger(set) || set < 1 || set > 15) return fail(res, 400, '局數錯誤');
        if (action === 'winner') {
            if (winner !== null && !SIDES.includes(winner)) return fail(res, 400, '勝方格式錯誤');
            payload = { ...base, action: 'liveSave', change: { set, winner } };
        } else {
            if (!SIDES.includes(side) || !Array.isArray(names) || names.length > 4) return fail(res, 400, '選手格式錯誤');
            // 名單在網站這邊，先問這場是哪兩隊再核對
            const { httpStatus, result } = await callGas({ ...base, action: 'liveGet' });
            if (result.status !== 'success') return res.status(httpStatus).json(result);
            const team = roster[result.live[side]] || [];
            if (names.some(n => !team.includes(n))) return fail(res, 400, '有選手不在名單上');
            payload = { ...base, action: 'liveSave', change: { set, side, names } };
        }
    } else if (action === 'award') {
        if (!SIDES.includes(side) || !['tb', 'hat', 'wh', 'bed'].includes(award) || ![1, -1].includes(add) || typeof name !== 'string' || !name || name.length > 30) {
            return fail(res, 400, '特殊獎格式錯誤');
        }
        payload = { ...base, action: 'liveSave', change: { award, side, name, add } };
    } else if (action === 'finish') {
        const rows = v => (Array.isArray(v) ? v.slice(0, 30) : []).map(a => {
            const n = x => Math.min(Math.max(parseInt(x, 10) || 0, 0), 99);
            return { name: String((a || {}).name || ''), tb: n(a && a.tb), hat: n(a && a.hat), wh: n(a && a.wh), bed: n(a && a.bed) };
        });
        payload = { ...base, action: 'liveFinish', ...(awards ? { awards: { home: rows(awards.home), away: rows(awards.away) } } : {}) };
    } else {
        return fail(res, 400, '不支援的動作');
    }

    const { httpStatus, result } = await callGas(payload);
    return res.status(httpStatus).json(result);
};
