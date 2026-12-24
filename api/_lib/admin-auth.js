/**
 * 後台身分驗證（伺服器端）
 *
 * 主辦帶後台密碼（環境變數 ADMIN_PASSWORD）。隊長用 LINE 登入，見 session.js。
 */
const crypto = require('crypto');

// 先雜湊成固定長度再比對，長度不同也不會提早結束而洩漏資訊
const digest = (s) => crypto.createHash('sha256').update(String(s)).digest();

function verifyAdmin(password) {
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected || typeof password !== 'string' || !password) return { ok: false };
    return { ok: crypto.timingSafeEqual(digest(password), digest(expected)) };
}

module.exports = { verifyAdmin };
