/**
 * Vercel API Route: 後台寫入代理
 *
 * 前端送 { password, payload } → 這裡驗密碼 → 補上密鑰轉給 Google Apps Script。
 * GAS 沒看到正確密鑰就拒收（見 scripts/gas_ttdarts.js 的 doPost），
 * 所以就算有人知道 /exec 網址也寫不進試算表。
 *
 * 環境變數（主辦自己在 Vercel 設定，不要寫進 repo）：
 *   ADMIN_PASSWORD  後台密碼
 *   GAS_URL         Apps Script 的 /exec 網址
 *   GAS_SECRET      隨機長字串，跟 GAS 指令碼屬性 WRITE_SECRET 相同
 */
const { verifyAdmin } = require('./_lib/admin-auth');

const WRONG_PASSWORD_DELAY_MS = 1000; // 拖慢連續猜密碼

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return fail(res, 405, 'Method not allowed');
    if (!process.env.ADMIN_PASSWORD || !process.env.GAS_URL || !process.env.GAS_SECRET) {
        return fail(res, 500, '伺服器尚未設定完成，請聯絡主辦');
    }

    const { password, payload } = req.body || {};
    if (!verifyAdmin(password).ok) {
        await new Promise(r => setTimeout(r, WRONG_PASSWORD_DELAY_MS));
        return fail(res, 403, '密碼錯誤');
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return fail(res, 400, '缺少要寫入的資料');
    }

    // 登入時只驗密碼，不寫入
    if (payload.action === 'ping') return res.status(200).json({ status: 'success' });

    let text;
    try {
        const r = await fetch(process.env.GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify({ ...payload, secret: process.env.GAS_SECRET })
        });
        text = await r.text();
    } catch (err) {
        console.error('save-game: 連不上 GAS', err);
        return fail(res, 502, '連不上試算表服務，請稍後再試');
    }

    let result;
    try {
        result = JSON.parse(text);
    } catch {
        // GAS 出錯時回的是 HTML 頁面
        console.error('save-game: GAS 回應不是 JSON', text.slice(0, 300));
        return fail(res, 502, '試算表服務回應異常，請先確認試算表有沒有寫入再重試');
    }
    if (result.message === 'unauthorized') {
        console.error('save-game: GAS_SECRET 與 WRITE_SECRET 不一致');
        return fail(res, 502, '伺服器密鑰設定不一致，請聯絡主辦');
    }
    return res.status(200).json(result);
};
