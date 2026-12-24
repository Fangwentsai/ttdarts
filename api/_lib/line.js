/** LINE Login 設定。Callback URL 必須跟 LINE Developers 後台填的一字不差。 */
const REDIRECT_URI = 'https://ttdarts.com/api/line-callback';
const ADMIN_PAGE = '/pages/admin.html';

const lineReady = () => !!(process.env.LINE_CHANNEL_ID && process.env.LINE_CHANNEL_SECRET && process.env.GAS_SECRET && process.env.GAS_URL);

module.exports = { REDIRECT_URI, ADMIN_PAGE, lineReady };
