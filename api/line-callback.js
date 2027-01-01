/**
 * Vercel API Route: LINE 授權完回到這裡。
 * 換 token → 請 LINE 驗證 id_token → 種下登入 cookie → 回後台頁。
 * 只證明「是哪個 LINE 使用者」，能不能登錄比賽由主辦核准決定。
 */
const crypto = require('crypto');
const { readState, clearStateCookie, sessionCookie } = require('./_lib/session');
const { REDIRECT_URI, ADMIN_PAGE, lineReady } = require('./_lib/line');

const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length
    && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

async function post(url, params) {
    const r = await fetch(url, { method: 'POST', body: new URLSearchParams(params) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${url} ${r.status} ${data.error || ''}`);
    return data;
}

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') return res.status(405).json({ status: 'error', message: 'Method not allowed' });

    const back = (reason, cookies = []) => {
        res.setHeader('Set-Cookie', [clearStateCookie(), ...cookies]);
        return res.redirect(302, reason ? `${ADMIN_PAGE}?login=${reason}` : `${ADMIN_PAGE}?line=1`);
    };
    if (!lineReady()) return back('setup');

    const { code, state, error } = req.query || {};
    if (error) return back('cancel');
    const saved = readState(req);
    if (!saved || !same(state, saved.state) || typeof code !== 'string' || !code) return back('expired');

    try {
        const token = await post('https://api.line.me/oauth2/v2.1/token', {
            grant_type: 'authorization_code',
            code,
            redirect_uri: REDIRECT_URI,
            client_id: process.env.LINE_CHANNEL_ID,
            client_secret: process.env.LINE_CHANNEL_SECRET
        });
        // LINE 會檢查簽章、期限、頻道和 nonce，不符就回 400
        const user = await post('https://api.line.me/oauth2/v2.1/verify', {
            id_token: token.id_token || '',
            client_id: process.env.LINE_CHANNEL_ID,
            nonce: saved.nonce
        });
        if (!/^U[0-9a-f]{32}$/.test(user.sub || '') || user.aud !== process.env.LINE_CHANNEL_ID || user.nonce !== saved.nonce) {
            throw new Error('id_token 內容不符');
        }
        return back(null, [sessionCookie({ sub: user.sub, name: String(user.name || '').slice(0, 40) })]);
    } catch (err) {
        console.error('line-callback:', err.message);
        return back('failed');
    }
};
