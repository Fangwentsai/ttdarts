/**
 * 一次性：補審自動審核上線前就送出的選手資料 PR。POST { number }
 * 只收本 repo 的 profile/ 分支、第一次填寫、內文還沒有審核結果的；審完會寫進內文，所以每份只會審一次。
 */
const roster = require('../data/player.json');
const { reviewProfile } = require('./_lib/review-profile');
const { profileId, findContactInfo, gh, mergePr, REPO } = require('./submit-profile');

const DONE = /要人確認|自動審核/;

module.exports = async (req, res) => {
    const fail = (s, error) => res.status(s).json({ error });
    if (req.method !== 'POST') return fail(405, 'Method not allowed');
    const number = Number((req.body || {}).number);
    if (!Number.isInteger(number) || number < 1) return fail(400, '編號錯誤');
    try {
        const { ok, data: pr } = await gh(`/pulls/${number}`);
        const id = ok && (/^profile\/([0-9a-f]{12})-\d+$/.exec(pr.head.ref) || [])[1];
        if (!id || pr.state !== 'open' || !pr.head.repo || pr.head.repo.full_name !== REPO || pr.base.ref !== 'main') return fail(400, '不是待審的選手資料');
        if (DONE.test(pr.body || '')) return fail(409, '已經審過了');

        const jsonPath = `data/profiles/${id}.json`, imagePath = `images/players/${id}.webp`, reasons = [];
        let usage;
        const file = async (path, ref) => gh(`/contents/${path}?ref=${ref}`);
        const [files, json, image, old, oldImage, open] = await Promise.all([
            gh(`/pulls/${number}/files?per_page=100`), file(jsonPath, pr.head.sha), file(imagePath, pr.head.sha),
            file(jsonPath, 'main'), file(imagePath, 'main'), gh('/pulls?state=open&per_page=100')
        ]);
        const p = json.ok ? JSON.parse(Buffer.from(json.data.content, 'base64').toString('utf8')) : {};
        const valid = files.ok && json.ok && files.data.every(f => [jsonPath, imagePath].includes(f.filename))
            && Object.keys(p).every(k => ['team', 'nick', 'avatar', 'bio'].includes(k))
            && profileId(p.team, p.nick) === id && (roster[p.team] || []).includes(p.nick)
            && (p.avatar === undefined ? image.status === 404 : p.avatar === `../${imagePath}` && image.ok && !!image.data.content)
            && (p.bio === undefined || (typeof p.bio === 'string' && [...p.bio].length <= 80 && !findContactInfo(p.bio)));
        if (!valid) reasons.push('檔案內容不符合格式');
        if (old.status !== 404 || oldImage.status !== 404) reasons.push('這位選手已經有資料，要更新請確認是本人');
        if (!open.ok || open.data.length >= 100 || open.data.filter(x => x.head.ref.startsWith(`profile/${id}-`)).length !== 1) reasons.push('這位選手還有另一筆待審');
        if (!reasons.length) {
            const review = await reviewProfile({ bio: p.bio || '', webp: p.avatar ? Buffer.from(image.data.content, 'base64') : null });
            usage = review.usage;
            if (review.verdict === 'reject') reasons.push('內容不適合放在網站上');
            else reasons.push(...(review.reasons || []));
        }
        const note = reasons.length ? `**要人確認**：${reasons.join('、')}` : '自動審核通過，會自動上線。';
        const marked = await gh(`/pulls/${number}`, { method: 'PATCH', body: JSON.stringify({ body: `${pr.body || ''}\n\n${note}` }) });
        if (!marked.ok) throw new Error('寫入審核結果失敗');
        return res.status(200).json({ number, team: p.team, nick: p.nick, reasons, usage, live: !reasons.length && await mergePr(number, pr.head.sha) });
    } catch (err) {
        console.error('review-pending error:', err.message);
        return fail(500, '審核失敗');
    }
};
