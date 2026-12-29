/**
 * Vercel API Route: 一位鏢手的鳳凰個人檔案和歷次紀錄（給 dev/phoenix.html 用）
 *
 *   GET  /api/phoenix → { status:'success', records:[新的在前] }   只讀紀錄
 *   POST /api/phoenix → 同上，先去鳳凰抓最新數字、存成一筆再回傳
 *                        上一筆不到一分鐘就不再存，回 tooSoon: true
 *
 * 紀錄存在 GitHub 的 phoenix-log 分支（log.json），不進 main，所以存檔不會觸發部署。
 * 寫入用選手資料頁同一個 GITHUB_TOKEN。只查下面這個會員編號，不收參數。
 */
const C_SEQ = '1239573';
const LOG_URL = 'https://api.github.com/repos/Fangwentsai/ttdarts/contents/log.json';
const LOG_BRANCH = 'phoenix-log';
const MIN_GAP_MS = 60 * 1000;
const SHOW = 30;

const num = v => { const n = parseFloat(v); return Number.isFinite(n) && n > 0 ? n : null; };
class UserError extends Error {}

function github(url, options = {}) {
    return fetch(url, {
        ...options,
        headers: {
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json'
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(8000)
    });
}

async function readLog() {
    const r = await github(`${LOG_URL}?ref=${LOG_BRANCH}`);
    if (!r.ok) throw new Error('讀取紀錄 HTTP ' + r.status);
    const file = await r.json();
    return { sha: file.sha, records: JSON.parse(Buffer.from(file.content, 'base64').toString('utf8')) };
}

async function fetchProfile() {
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
    if (!webrate) throw new UserError('鳳凰目前沒有公開這位的數字');
    return {
        name: String(info.name).trim(),
        shop: [info.shopname, info.shopplace].filter(Boolean).join('・'),
        level: Math.min(30, Math.floor(webrate)),
        webrate,
        general: num(info.general_rate),
        competition: num(info.competition_rate),
        ppd: num(info.ppd_tapd),
        mpr: num(info.mpr_tapd),
        checkedAt: new Date().toISOString()
    };
}

const tooSoon = records => records.length > 0 && Date.now() - Date.parse(records[records.length - 1].checkedAt) < MIN_GAP_MS;

module.exports = async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const send = (records, extra = {}) => res.status(200).json({ status: 'success', records: records.slice(-SHOW).reverse(), ...extra });
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ status: 'error', message: 'Method not allowed' });

    try {
        let log = await readLog();
        if (req.method === 'GET') return send(log.records);
        if (tooSoon(log.records)) return send(log.records, { tooSoon: true });

        const latest = await fetchProfile();
        for (let attempt = 0; attempt < 2; attempt++) {
            const records = [...log.records, latest];
            const r = await github(LOG_URL, {
                method: 'PUT',
                body: JSON.stringify({
                    message: '鳳凰紀錄 ' + latest.checkedAt,
                    content: Buffer.from(JSON.stringify(records, null, 1) + '\n').toString('base64'),
                    branch: LOG_BRANCH,
                    sha: log.sha
                })
            });
            if (r.ok) return send(records);
            if (r.status !== 409) throw new Error('寫入紀錄 HTTP ' + r.status);
            // 有人同時按：重讀，對方剛存好就直接用
            log = await readLog();
            if (tooSoon(log.records)) return send(log.records, { tooSoon: true });
        }
        throw new Error('寫入紀錄一直衝突');
    } catch (e) {
        console.error('phoenix', e.message);
        const known = e instanceof UserError;
        return res.status(known ? 404 : 502).json({ status: 'error', message: known ? e.message : '暫時抓不到或存不了，請稍後再試' });
    }
};
