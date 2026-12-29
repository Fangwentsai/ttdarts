/**
 * Vercel API Route: 賽前排陣
 *
 *   GET                                → 公開狀態 { games: { G13: { home, away, sets? } } }
 *                                        home/away 是「存好了沒」；兩隊都存好才會有 sets
 *                                        比賽中多 live: true，sets 帶每局 winner
 *   POST { action: 'mine', gameId }    → 隊長看自己隊存過的排陣
 *   POST { action: 'save', gameId, sets, confirmPublish } → 存排陣
 *
 *   POST { action: 'clear', gameId, test: true } → 清掉這一場的測試資料
 *
 * 管理員測試模式：GET ?test=1，POST 帶 test: true 和 team。資料跟正式的分開，權限由 GAS 檢查。
 *
 * 還沒公開的排陣只存在 GAS 指令碼屬性，不寫進試算表（試算表是公開的）。
 * 隊伍、場次、開放時間、能不能再改，都由 GAS 在鎖裡檢查。
 */
const { readSession } = require('./_lib/session');
const { callGas } = require('./_lib/gas');
const { check, CLOSE_TIME, CLOSE_MS } = require('../js/lineup-rules');
const { SEASONS, CURRENT_SEASON } = require('../config/config.js');
const roster = require('../data/player.json');

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });

// 比賽日 21:05 截止。日期讀賽程表；讀不到就放行，交給 GAS 擋（當天 24:00）
async function isClosed(gameId) {
    try {
        const s = SEASONS[CURRENT_SEASON];
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${s.sheetId}/values/schedule!A:B?key=${s.apiKey}`;
        const r = await fetch(url, { headers: { Referer: 'https://ttdarts.com/' }, signal: AbortSignal.timeout(5000) });
        if (!r.ok) throw new Error('Sheets HTTP ' + r.status);
        const row = ((await r.json()).values || []).find(x => String(x[0]).trim() === gameId);
        const m = String((row || [])[1] || '').trim().match(/^(\d{4})\D(\d{1,2})\D(\d{1,2})/);
        if (!m) throw new Error('賽程表沒有日期');
        return Date.now() >= Date.UTC(+m[1], m[2] - 1, +m[3], -8) + CLOSE_MS;
    } catch (e) {
        console.error('lineup isClosed', gameId, e.message);
        return false;
    }
}

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!process.env.GAS_URL || !process.env.GAS_SECRET) return fail(res, 500, '伺服器尚未設定完成');

    if (req.method === 'GET' && (req.query || {}).test) {
        const admin = readSession(req);
        if (!admin) return fail(res, 401, '請先用 LINE 登入');
        const { httpStatus, result } = await callGas({ action: 'lineupPublic', captain: admin.sub, test: true });
        return res.status(httpStatus).json(result);
    }
    if (req.method === 'GET') {
        const { httpStatus, result } = await callGas({ action: 'lineupPublic' });
        // 只快取成功的結果，擋住大量訪客同時打到 GAS
        if (result.status === 'success') res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=15, stale-while-revalidate=25');
        return res.status(httpStatus).json(result);
    }
    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');

    const user = readSession(req);
    if (!user) return fail(res, 401, '請先用 LINE 登入');
    const { action, gameId, sets, confirmPublish, test, team } = req.body || {};
    const mode = test === true ? { test: true, team } : {};
    if (!/^G\d{1,3}$/.test(gameId || '')) return fail(res, 400, '場次格式錯誤');

    if (action === 'mine') {
        const { httpStatus, result } = await callGas({ action: 'lineupMine', captain: user.sub, gameId, ...mode });
        return res.status(httpStatus).json(result);
    }
    if (action === 'clear') {
        const { httpStatus, result } = await callGas({ action: 'testClear', captain: user.sub, gameId, ...mode });
        return res.status(httpStatus).json(result);
    }
    if (action !== 'save') return fail(res, 400, '不支援的動作');

    if (!mode.test && await isClosed(gameId)) return fail(res, 403, `排陣已在 ${CLOSE_TIME} 截止，不能再存`);

    const { result: me } = await callGas({ action: 'captainStatus', sub: user.sub });
    if (me.status !== 'success') return fail(res, 502, me.message);
    if (!me.member || me.member.status !== 'approved') return fail(res, 403, '你的隊長權限還沒核准');
    const saveTeam = mode.test ? String(team) : me.member.team;
    const { errors } = check(sets, Object.hasOwn(roster, saveTeam) ? roster[saveTeam] : []);
    if (errors.length) return fail(res, 400, errors.join('\n'));

    const { httpStatus, result } = await callGas({
        action: 'lineupSave', captain: user.sub, team: saveTeam, gameId, sets, confirmPublish: confirmPublish === true, ...mode
    });
    return res.status(httpStatus).json(result);
};
