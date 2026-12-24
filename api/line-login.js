/**
 * Vercel API Route: 隊長登入第一步，轉去 LINE 授權頁。
 *
 * 環境變數：LINE_CHANNEL_ID、LINE_CHANNEL_SECRET（主辦在 Vercel 設定，不要寫進 repo）
 */
const crypto = require('crypto');
const { stateCookie } = require('./_lib/session');
const { REDIRECT_URI, ADMIN_PAGE, lineReady } = require('./_lib/line');

module.exports = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') return res.status(405).json({ status: 'error', message: 'Method not allowed' });
    if (!lineReady()) return res.redirect(302, `${ADMIN_PAGE}?login=setup`);

    // state 擋偽造的回呼、nonce 擋重放的 id_token，兩個都要跟回來的一致
    const state = crypto.randomBytes(16).toString('hex');
    const nonce = crypto.randomBytes(16).toString('hex');
    res.setHeader('Set-Cookie', stateCookie({ state, nonce }));
    return res.redirect(302, 'https://access.line.me/oauth2/v2.1/authorize?' + new URLSearchParams({
        response_type: 'code',
        client_id: process.env.LINE_CHANNEL_ID,
        redirect_uri: REDIRECT_URI,
        state,
        nonce,
        scope: 'openid profile'
    }));
};
