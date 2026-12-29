/**
 * Vercel API Route: 即時查一位鏢手的鳳凰個人檔案（給 dev/phoenix.html 用）
 *
 *   GET /api/phoenix → { status:'success', name, shop, webrate, general, competition, level, ppd, mpr, checkedAt }
 *
 * 只查下面這個會員編號，不收參數，避免變成任何人都能用的轉接站。
 * 瀏覽器直接打 phoenixdarts.com 會被 CORS 擋，所以要經過這裡。
 */
const C_SEQ = '1239573';

const fail = (res, status, message) => res.status(status).json({ status: 'error', message });
const num = v => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : null; };

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') return fail(res, 405, 'Method not allowed');
    try {
        const r = await fetch('https://www.phoenixdarts.com/tw/mypage_user/myinfo/page/1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' },
            body: new URLSearchParams({ c_seq: C_SEQ, csrf_hi_name: '' }),
            signal: AbortSignal.timeout(8000)
        });
        if (!r.ok) throw new Error('Phoenix HTTP ' + r.status);
        const info = (await r.json()).myinfo || {};
        const webrate = num(info.webrate);
        // 對方把個人檔案設成不公開時，名字和數字都會是空的
        if (!webrate) return fail(res, 404, '鳳凰目前沒有公開這位的數字');

        // 一分鐘內重複按，不用再打擾鳳凰的主機
        res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60');
        return res.status(200).json({
            status: 'success',
            name: String(info.name).trim(),
            shop: [info.shopname, info.shopplace].filter(Boolean).join('・'),
            level: Math.min(30, Math.floor(webrate)),
            webrate,
            general: num(info.general_rate),
            competition: num(info.competition_rate),
            ppd: num(info.ppd_tapd),
            mpr: num(info.mpr_tapd),
            checkedAt: new Date().toISOString()
        });
    } catch (e) {
        console.error('phoenix', e.message);
        return fail(res, 502, '鳳凰網站暫時沒有回應，請稍後再試');
    }
};
