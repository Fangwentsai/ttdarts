/**
 * 後台身分驗證（伺服器端）
 *
 * 兩種身分：
 *   主辦  帶後台密碼（環境變數 ADMIN_PASSWORD），全部場次都能登錄、修改
 *   隊長  用 LINE 登入的 cookie，只能登錄自己隊、還沒有比分的場次
 *         （是否核准、場次對不對，由 GAS 在寫入當下檢查）
 */
const crypto = require('crypto');
const { readSession } = require('./session');

// 先雜湊成固定長度再比對，長度不同也不會提早結束而洩漏資訊
const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();

function verifyAdmin(password) {
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected || typeof password !== 'string' || !password) return { ok: false };
    return { ok: crypto.timingSafeEqual(digest(password), digest(expected)) };
}

/** 有帶密碼就只看密碼，沒帶才看隊長登入。回傳 { kind: 'admin' } / { kind: 'captain', user } / null */
function identify(req) {
    const { password } = req.body || {};
    if (password) return verifyAdmin(password).ok ? { kind: 'admin' } : null;
    const user = readSession(req);
    return user ? { kind: 'captain', user } : null;
}

module.exports = { verifyAdmin, identify };
