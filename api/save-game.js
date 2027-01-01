/**
 * Vercel API Route: 後台寫入代理
 *
 * 前端送 { password, payload }（勾過「30 天內不用再輸入密碼」的裝置靠 cookie，不帶 password） → 這裡確認身分 → 補上密鑰轉給 Google Apps Script。
 * GAS 沒看到正確密鑰就拒收（見 scripts/gas_ttdarts.js 的 doPost），
 * 所以就算有人知道 /exec 網址也寫不進試算表。
 *
 * 只給主辦用。隊長排陣和記分走 api/lineup.js、api/live.js。
 *
 * 環境變數（主辦自己在 Vercel 設定，不要寫進 repo）：
 *   ADMIN_PASSWORD  後台密碼
 *   GAS_URL         Apps Script 的 /exec 網址
 *   GAS_SECRET      隨機長字串，跟 GAS 指令碼屬性 WRITE_SECRET 相同
 */
const { isAdminRequest } = require('./_lib/admin-auth');
const { adminCookie, clearAdminCookie } = require('./_lib/session');
const { callGas } = require('./_lib/gas');

const WRONG_PASSWORD_DELAY_MS = 1000; // 拖慢連續猜密碼

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
    if (!process.env.ADMIN_PASSWORD || !process.env.GAS_URL || !process.env.GAS_SECRET) {
        return fail(res, 500, '伺服器尚未設定完成，請聯絡主辦');
    }

    const { password, payload } = req.body || {};
    // 登出：清掉這台裝置的 cookie，不用先驗證
    if (payload && payload.action === 'forget') {
        res.setHeader('Set-Cookie', clearAdminCookie());
        return res.status(200).json({ status: 'success' });
    }
    if (!isAdminRequest(req)) {
        if (!password) return fail(res, 403, '登入已過期，請重新登入');
        await new Promise(r => setTimeout(r, WRONG_PASSWORD_DELAY_MS));
        return fail(res, 403, '密碼錯誤');
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return fail(res, 400, '缺少要寫入的資料');
    }

    // 登入時只驗身分，不寫入。勾了記住才發 cookie，而且一定要這次真的輸入過密碼
    if (payload.action === 'ping') {
        if (password && payload.remember === true) res.setHeader('Set-Cookie', adminCookie());
        return res.status(200).json({ status: 'success' });
    }

    const { httpStatus, result } = await callGas(payload);
    return res.status(httpStatus).json(result);
};
