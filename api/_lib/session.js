/**
 * 隊長登入狀態：簽章過的 HttpOnly cookie，只記「這個人是誰」（LINE 的使用者代號），
 * 不記權限。權限每次都問 GAS（見 scripts/gas_ttdarts.js 的 captain*），
 * 主辦移除權限後立刻失效，不必等 cookie 過期。
 *
 * 簽章金鑰從 GAS_SECRET 衍生，不用多設一個環境變數。
 */
const crypto = require('crypto');

const SESSION_COOKIE = 'tt_captain';
const ADMIN_COOKIE = 'tt_admin';
const STATE_COOKIE = 'tt_line_state';
const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // 30 天
const STATE_MAX_AGE = 10 * 60;             // 登入流程 10 分鐘內要走完

const key = (purpose) => crypto.createHmac('sha256', process.env.GAS_SECRET).update(purpose).digest();
const hmac = (body, purpose) => crypto.createHmac('sha256', key(purpose)).update(body).digest('base64url');

function seal(data, purpose, maxAge) {
    const body = Buffer.from(JSON.stringify({ ...data, exp: Math.floor(Date.now() / 1000) + maxAge })).toString('base64url');
    return `${body}.${hmac(body, purpose)}`;
}

function open(token, purpose) {
    if (!process.env.GAS_SECRET || typeof token !== 'string') return null;
    const [body, sig, extra] = token.split('.');
    if (!body || !sig || extra !== undefined) return null;
    const a = Buffer.from(sig), b = Buffer.from(hmac(body, purpose));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
        const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
        return data.exp > Date.now() / 1000 ? data : null;
    } catch {
        return null;
    }
}

function readCookie(req, name) {
    for (const part of String((req.headers || {}).cookie || '').split(';')) {
        const i = part.indexOf('=');
        if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
    }
    return null;
}

// SameSite=Lax：別的網站送來的 POST 不會帶上這個 cookie
const cookie = (name, value, maxAge) =>
    `${name}=${value}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

// 主辦勾「30 天內不用再輸入密碼」。簽章綁目前的密碼，ADMIN_PASSWORD 一換，所有裝置都要重新登入
const adminPurpose = () => `admin-session-v1:${crypto.createHash('sha256').update(String(process.env.ADMIN_PASSWORD)).digest('hex')}`;

module.exports = {
    adminCookie: () => cookie(ADMIN_COOKIE, seal({ admin: true }, adminPurpose(), SESSION_MAX_AGE), SESSION_MAX_AGE),
    clearAdminCookie: () => cookie(ADMIN_COOKIE, '', 0),
    isRememberedAdmin: (req) => !!process.env.ADMIN_PASSWORD && !!open(readCookie(req, ADMIN_COOKIE), adminPurpose()),
    sessionCookie: (user) => cookie(SESSION_COOKIE, seal(user, 'captain-session-v1', SESSION_MAX_AGE), SESSION_MAX_AGE),
    clearSessionCookie: () => cookie(SESSION_COOKIE, '', 0),
    /** 回傳 { sub, name } 或 null */
    readSession: (req) => open(readCookie(req, SESSION_COOKIE), 'captain-session-v1'),
    stateCookie: (data) => cookie(STATE_COOKIE, seal(data, 'line-state-v1', STATE_MAX_AGE), STATE_MAX_AGE),
    clearStateCookie: () => cookie(STATE_COOKIE, '', 0),
    readState: (req) => open(readCookie(req, STATE_COOKIE), 'line-state-v1')
};
