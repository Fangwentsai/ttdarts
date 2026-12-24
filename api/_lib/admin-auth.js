/**
 * 後台身分驗證（伺服器端）
 *
 * 目前只有一組共用密碼（環境變數 ADMIN_PASSWORD）。
 * 之後要換成 Google 登入、依隊長／副隊長分權限時，改這一支就好，
 * 呼叫端（api/save-game.js、api/analyze-scoresheet.js）只看回傳的 ok。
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
