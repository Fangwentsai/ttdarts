/**
 * Vercel API Route: 隊長自己的登入狀態與權限申請。
 *
 *   GET                       → { status, user, member }；沒登入 user 是 null
 *   POST { action: 'apply', team, role, nick } → 送出申請，等主辦核准
 *   POST { action: 'apply', role: '管理員' }     → 主辦自己申請，不屬於任何隊伍
 *   POST { action: 'logout' } → 登出
 *
 * 核准、移除由主辦在後台做，走 /api/save-game（要後台密碼）。
 */
const { readSession, clearSessionCookie } = require('./_lib/session');
const { callGas } = require('./_lib/gas');
const roster = require('../data/player.json');

const ROLES = ['隊長', '副隊長'];
const fail = (res, status, message) => res.status(status).json({ status: 'error', message });

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const user = readSession(req);

    if (req.method === 'GET') {
        if (!user) return res.status(200).json({ status: 'success', user: null });
        const { httpStatus, result } = await callGas({ action: 'captainStatus', sub: user.sub });
        if (result.status !== 'success') return res.status(httpStatus).json(result);
        return res.status(200).json({ status: 'success', user: { name: user.name }, member: result.member });
    }
    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');

    const { action, team, role, nick } = req.body || {};
    if (action === 'logout') {
        res.setHeader('Set-Cookie', clearSessionCookie());
        return res.status(200).json({ status: 'success' });
    }
    if (action !== 'apply') return fail(res, 400, '不支援的動作');
    if (!user) return fail(res, 401, '請先用 LINE 登入');
    // 不屬於任何隊伍，所以就算核准了也動不到正式的排陣和記分；測試模式要另外設成管理員才能用
    if (role === '管理員') {
        const { httpStatus, result } = await callGas({ action: 'captainApply', sub: user.sub, name: user.name, team: '主辦', role, nick: String(user.name || '主辦').slice(0, 40) });
        return res.status(httpStatus).json(result);
    }
    if (typeof team !== 'string' || !Object.hasOwn(roster, team) || !roster[team].includes(nick)) {
        return fail(res, 400, '請選擇隊伍和你的暱稱');
    }
    if (!ROLES.includes(role)) return fail(res, 400, '請選擇身分');

    const { httpStatus, result } = await callGas({ action: 'captainApply', sub: user.sub, name: user.name, team, role, nick });
    return res.status(httpStatus).json(result);
};
