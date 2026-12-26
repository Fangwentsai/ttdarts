/**
 * Vercel API Route: sitemap.xml（vercel.json 把 /sitemap.xml 改寫到這裡）
 *
 * 每次讀試算表的 results 分頁，比賽登錄賽果後就自動收錄該場網址，不用重新部署。
 * 新增一屆只要改 config/config.js；新增靜態頁請加到 STATIC_PAGES。
 */
const { SEASONS, CURRENT_SEASON } = require('../config/config.js');

const BASE = 'https://ttdarts.com';
const STATIC_PAGES = ['rule', 'shops', 'awards', 'darts-guide', 'about', 'about-en',
    'privacy', 'privacy-en', 'terms', 'terms-en'];

// 2026/12/8 → 2026-12-08，格式不對回 null
const isoDate = v => {
    const m = String(v || '').trim().match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
};

async function finishedGames(season) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${season.sheetId}/values/results!A:I?key=${season.apiKey}`;
    // 金鑰限制只有本站能用，所以要帶 Referer
    const r = await fetch(url, { headers: { Referer: BASE + '/' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error('Sheets HTTP ' + r.status);
    const games = new Map();
    ((await r.json()).values || []).slice(1).forEach(row => {
        const id = String(row[1] || '').trim().toLowerCase();
        if (/^g\d+$/.test(id)) games.set(id, isoDate(row[0]));
    });
    return [...games].sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }));
}

module.exports = async (req, res) => {
    const urls = [];
    let ok = true;
    const nums = Object.keys(SEASONS).map(Number).sort((a, b) => b - a);
    const seasons = await Promise.all(nums.map(async num => {
        const s = SEASONS[num];
        let games = [];
        try { games = await finishedGames(s); } catch (e) { ok = false; console.error('sitemap', num, e.message); }
        const latest = games.map(g => g[1]).filter(Boolean).sort().pop() || null;
        return { num, s, games, latest };
    }));
    const current = seasons.find(x => x.num === CURRENT_SEASON);

    urls.push(['/', current.latest], ['/pages/news.html', current.latest]);
    seasons.forEach(({ s, latest }) => urls.push([`/pages/${s.schedulePage}.html`, latest], [`/pages/${s.rankPage}.html`, latest]));
    STATIC_PAGES.forEach(p => urls.push([`/pages/${p}.html`, null]));
    seasons.forEach(({ s, games }) => games.forEach(([id, date]) => urls.push([`/game_result/${s.resultDir}/${id}.html`, date])));

    const body = urls.map(([loc, date]) =>
        `  <url>\n    <loc>${BASE}${loc}</loc>${date ? `\n    <lastmod>${date}</lastmod>` : ''}\n  </url>`).join('\n');
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    // 試算表讀不到時仍給固定頁面，但不快取
    res.setHeader('Cache-Control', ok ? 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' : 'no-store');
    res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
};
