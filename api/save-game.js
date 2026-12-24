/**
 * Vercel API Route: 後台寫入代理
 *
 * 前端送 { password, payload } → 這裡確認身分 → 補上密鑰轉給 Google Apps Script。
 * GAS 沒看到正確密鑰就拒收（見 scripts/gas_ttdarts.js 的 doPost），
 * 所以就算有人知道 /exec 網址也寫不進試算表。
 *
 * 主辦帶密碼，什麼都能送；隊長靠 LINE 登入的 cookie，只能登錄比賽和記錄辨識結果。
 *
 * 環境變數（主辦自己在 Vercel 設定，不要寫進 repo）：
 *   ADMIN_PASSWORD  後台密碼
 *   GAS_URL         Apps Script 的 /exec 網址
 *   GAS_SECRET      隨機長字串，跟 GAS 指令碼屬性 WRITE_SECRET 相同
 */
const { identify } = require('./_lib/admin-auth');
const { callGas } = require('./_lib/gas');
const roster = require('../data/player.json');

const WRONG_PASSWORD_DELAY_MS = 1000; // 拖慢連續猜密碼

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });

/** 隊長送來的比賽：只挑認得的欄位，選手一定要在名單上。有問題回傳錯誤訊息字串 */
function captainGame(p) {
    const { gameId, gameDate, homeTeam, awayTeam } = p;
    const teams = { home: homeTeam, away: awayTeam };
    if (!/^G\d{1,3}$/.test(gameId) || !/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(gameDate)) return '場次或日期格式錯誤';
    if ([homeTeam, awayTeam].some(t => typeof t !== 'string' || !Object.hasOwn(roster, t))) return '找不到隊伍';
    if (!Array.isArray(p.sets) || p.sets.length !== 15) return '必須填完 15 局';

    const sets = [];
    for (const s of p.sets) {
        if (!s || !Number.isInteger(s.set) || !['home', 'away'].includes(s.winner)) return '局數或勝方格式錯誤';
        for (const side of ['home', 'away']) {
            if (!Array.isArray(s[side]) || !s[side].length || s[side].length > 4) return `SET${s.set} 選手人數不對`;
            const bad = s[side].find(n => !roster[teams[side]].includes(n));
            if (bad !== undefined) return `SET${s.set} 有選手不在 ${teams[side]} 名單上`;
        }
        sets.push({ set: s.set, home: s.home, away: s.away, winner: s.winner });
    }

    const awards = { home: [], away: [] };
    for (const side of ['home', 'away']) {
        const rows = (p.awards || {})[side] || [];
        if (!Array.isArray(rows) || rows.length > 30) return '獎勵紀錄格式錯誤';
        for (const a of rows) {
            if (!a || !roster[teams[side]].includes(a.name)) return `獎勵紀錄有選手不在 ${teams[side]} 名單上`;
            const n = v => Math.min(Math.max(parseInt(v, 10) || 0, 0), 99);
            awards[side].push({ name: a.name, tb: n(a.tb), hat: n(a.hat), wh: n(a.wh), bed: n(a.bed) });
        }
    }
    return { gameId, gameDate, homeTeam, awayTeam, sets, awards };
}

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
    if (!process.env.ADMIN_PASSWORD || !process.env.GAS_URL || !process.env.GAS_SECRET) {
        return fail(res, 500, '伺服器尚未設定完成，請聯絡主辦');
    }

    const who = identify(req);
    if (!who) {
        await new Promise(r => setTimeout(r, WRONG_PASSWORD_DELAY_MS));
        return (req.body || {}).password ? fail(res, 403, '密碼錯誤') : fail(res, 403, '請先登入');
    }
    const { payload } = req.body;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return fail(res, 400, '缺少要寫入的資料');
    }

    let forward = payload;
    if (who.kind === 'captain') {
        if (payload.action === 'logOcrResult') {
            const text = v => String(v || '').slice(0, 40);
            forward = {
                action: 'logOcrResult', result: payload.result, timestamp: new Date().toISOString(),
                gameCode: text(payload.gameCode), homeTeam: text(payload.homeTeam), awayTeam: text(payload.awayTeam)
            };
        } else if (payload.action) {
            return fail(res, 403, '這個功能只有主辦可以使用');
        } else {
            forward = captainGame(payload);
            if (typeof forward === 'string') return fail(res, 400, forward);
        }
        // GAS 看到 captain 就會套用隊長的限制
        forward.captain = who.user.sub;
    } else if (payload.action === 'ping') {
        // 登入時只驗密碼，不寫入
        return res.status(200).json({ status: 'success' });
    }

    const { httpStatus, result } = await callGas(forward);
    return res.status(httpStatus).json(result);
};
