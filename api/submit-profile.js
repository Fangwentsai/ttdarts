/**
 * Vercel API Route: 選手自助填寫照片與簡介
 *
 * 流程（見 PLAYER_PROFILE.md）：
 *   1. 驗證 Cloudflare Turnstile（擋機器人）
 *   2. 確認「隊名|暱稱」真的在 data/player.json 名單裡
 *   3. 照片用 sharp 重新解碼、縮到寬 720、轉 webp——順便去掉 EXIF（GPS 等），
 *      也確保上傳的真的是圖片
 *   4. OpenAI 審照片和簡介（api/_lib/review-profile.js），明顯色情或暴力直接退件
 *   5. 在 GitHub 開一個 PR。第一次填寫而且審過的自動 merge 上線；
 *      要蓋掉已上線的資料、有疑慮、審核出錯，都留著等主辦或阿修決定。
 *
 * 每位選手一個檔案（data/profiles/<id>.json、images/players/<id>.webp），
 * id = sha256("隊名|暱稱") 前 12 碼。多筆 PR 同時開著也不會互相衝突。
 *
 * 環境變數（主辦自己在 Vercel 設定，不要寫進 repo）：
 *   TURNSTILE_SECRET_KEY  Cloudflare Turnstile 的 secret key
 *   GITHUB_TOKEN          fine-grained token，只限本 repo，Contents + Pull requests 讀寫
 *   OPENAI_API_KEY        跟分紙辨識共用；沒有設定就全部留給人審
 */

const crypto = require('crypto');
const sharp = require('sharp');
const { reviewProfile } = require('./_lib/review-profile');

const REPO = 'Fangwentsai/ttdarts';
const BASE_BRANCH = 'main';
const SITE_ORIGIN = 'https://ttdarts.com';
const BIO_MAX = 80;
const MIN_WIDTH = 400;
const OUT_WIDTH = 720;
const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

function profileId(team, nick) {
    return crypto.createHash('sha256').update(`${team}|${nick}`).digest('hex').slice(0, 12);
}

// 簡介裡不能有電話、LINE ID 這類聯絡方式（repo 是公開的）
function findContactInfo(text) {
    const digits = text.replace(/[\s\-－()（）]/g, '');
    if (/09\d{8}/.test(digits) || /\+?886\d{8,9}/.test(digits)) return '電話號碼';
    if (/line\s*(id)?\s*[:：@]/i.test(text) || /@[a-z0-9._-]{3,}/i.test(text)) return 'LINE ID';
    return null;
}

async function verifyTurnstile(token, ip) {
    const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: token });
    if (ip) body.append('remoteip', ip);
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const data = await r.json();
    return !!data.success;
}

async function gh(path, options = {}) {
    const r = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
        ...options,
        headers: {
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json',
            ...(options.headers || {})
        }
    });
    const text = await r.text();
    const data = text ? JSON.parse(text) : {};
    return { ok: r.ok, status: r.status, data };
}

async function putFile(branch, path, contentBase64, message) {
    // 檔案已存在（選手第二次送出）要帶舊的 sha 才能覆蓋
    const existing = await gh(`/contents/${encodeURI(path)}?ref=${branch}`);
    const body = { message, content: contentBase64, branch };
    if (existing.ok && existing.data.sha) body.sha = existing.data.sha;
    const r = await gh(`/contents/${encodeURI(path)}`, { method: 'PUT', body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`寫入 ${path} 失敗（${r.status}）`);
}

// 剛開的 PR，GitHub 要幾秒才算得出能不能合併，所以多試幾次。合併不了就留給人處理
async function mergePr(number, sha) {
    for (let i = 0; i < 4; i++) {
        if (i) await new Promise(done => setTimeout(done, 2000));
        const r = await gh(`/pulls/${number}/merge`, { method: 'PUT', body: JSON.stringify({ sha, merge_method: 'squash' }) });
        if (r.ok && r.data.merged) return true;
        if (r.status !== 405 && r.status !== 409) break;
    }
    return false;
}

module.exports = async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    if (!process.env.TURNSTILE_SECRET_KEY || !process.env.GITHUB_TOKEN) {
        return res.status(500).json({ error: '伺服器尚未設定完成，請聯絡主辦' });
    }

    try {
        const { team, nick, bio, image, turnstileToken } = req.body || {};

        if (!turnstileToken) return res.status(400).json({ error: '請先完成真人驗證' });
        const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim();
        if (!(await verifyTurnstile(turnstileToken, ip))) {
            return res.status(403).json({ error: '真人驗證失敗，請重新整理頁面再試一次' });
        }

        if (typeof team !== 'string' || typeof nick !== 'string' || !team || !nick) {
            return res.status(400).json({ error: '請選擇隊伍和暱稱' });
        }
        const rosterRes = await fetch(`${SITE_ORIGIN}/data/player.json`);
        const roster = await rosterRes.json();
        if (!Array.isArray(roster[team]) || !roster[team].includes(nick)) {
            return res.status(400).json({ error: '名單裡找不到這位選手' });
        }

        const cleanBio = String(bio || '')
            .replace(/\r\n?/g, '\n')
            .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '')
            .replace(/\n{2,}/g, '\n')
            .trim();
        if ([...cleanBio].length > BIO_MAX) {
            return res.status(400).json({ error: `簡介請在 ${BIO_MAX} 字以內` });
        }
        if (cleanBio.split('\n').length > 3) {
            return res.status(400).json({ error: '簡介最多三行' });
        }
        const contact = findContactInfo(cleanBio);
        if (contact) return res.status(400).json({ error: `簡介裡不能放${contact}` });

        if (!image && !cleanBio) return res.status(400).json({ error: '請上傳照片或填寫簡介' });

        let webp = null;
        if (image) {
            const raw = Buffer.from(String(image).replace(/^data:[^,]+,/, ''), 'base64');
            if (raw.length > MAX_UPLOAD_BYTES) return res.status(400).json({ error: '照片檔案太大' });
            let meta;
            try {
                meta = await sharp(raw).metadata();
            } catch {
                return res.status(400).json({ error: '無法讀取照片，請換一張' });
            }
            if (!meta.width || meta.width < MIN_WIDTH) {
                return res.status(400).json({ error: `照片解析度太低（寬度至少 ${MIN_WIDTH}px）` });
            }
            webp = await sharp(raw)
                .rotate() // 依 EXIF 方向轉正，輸出時 EXIF 會被移除
                .resize({ width: OUT_WIDTH, withoutEnlargement: true })
                .webp({ quality: 82 })
                .toBuffer();
        }

        const id = profileId(team, nick);
        const review = await reviewProfile({ bio: cleanBio, webp });
        if (review.verdict === 'reject') return res.status(400).json({ error: '照片或簡介的內容不適合放在網站上，請換一份再送出' });

        const branch = `profile/${id}-${Date.now()}`;
        const imagePath = `images/players/${id}.webp`;
        const jsonPath = `data/profiles/${id}.json`;

        const mainRef = await gh(`/git/ref/heads/${BASE_BRANCH}`);
        if (!mainRef.ok) throw new Error('讀取 main 失敗');
        const newRef = await gh('/git/refs', {
            method: 'POST',
            body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: mainRef.data.object.sha })
        });
        if (!newRef.ok) throw new Error('建立分支失敗');

        // 只有第一次填寫才自動上線，避免有人冒名蓋掉別人的資料
        const old = await gh(`/contents/${encodeURI(jsonPath)}?ref=${BASE_BRANCH}`);
        const open = await gh('/pulls?state=open&per_page=100');
        const reasons = [...(review.reasons || [])];
        if (old.status !== 404) reasons.push('這位選手已經有資料，要更新請確認是本人');
        if (!open.ok || open.data.length >= 100 || open.data.some(p => p.head.ref.startsWith(`profile/${id}-`))) reasons.push('這位選手還有另一筆待審');

        // 沒傳新照片時保留原本的照片
        let avatar = null;
        if (webp) {
            await putFile(branch, imagePath, webp.toString('base64'), `選手照片：${team} ${nick}`);
            avatar = `../${imagePath}`;
        } else {
            if (old.ok) {
                try {
                    avatar = JSON.parse(Buffer.from(old.data.content, 'base64').toString('utf8')).avatar || null;
                } catch { /* 舊檔壞掉就當沒有 */ }
            }
        }

        const profile = { team, nick };
        if (avatar) profile.avatar = avatar;
        if (cleanBio) profile.bio = cleanBio;
        await putFile(
            branch,
            jsonPath,
            Buffer.from(JSON.stringify(profile, null, 2) + '\n').toString('base64'),
            `選手簡介：${team} ${nick}`
        );

        const prBody = [
            `**隊伍**：${team}`,
            `**暱稱**：${nick}`,
            '',
            '**簡介**：',
            cleanBio ? cleanBio.split('\n').map(l => `> ${l}`).join('\n') : '（未填）',
            '',
            webp ? `**照片**：\n\n![照片](https://raw.githubusercontent.com/${REPO}/${branch}/${imagePath})` : '**照片**：未更新',
            '',
            '---',
            reasons.length ? `**要人確認**：${reasons.join('、')}` : '自動審核通過，會自動上線。',
            '',
            '由選手自助表單送出。要人確認的，看過沒問題再 Merge，Merge 後會自動部署。'
        ].join('\n');

        const pr = await gh('/pulls', {
            method: 'POST',
            body: JSON.stringify({ title: `選手資料：${team} ${nick}`, head: branch, base: BASE_BRANCH, body: prBody })
        });
        if (!pr.ok) throw new Error('建立審核請求失敗');

        const live = !reasons.length && await mergePr(pr.data.number, pr.data.head.sha);
        return res.status(200).json({ ok: true, live });
    } catch (err) {
        console.error('submit-profile error:', err);
        return res.status(500).json({ error: '送出失敗，請稍後再試' });
    }
};

module.exports.profileId = profileId;
module.exports.findContactInfo = findContactInfo;
Object.assign(module.exports, { gh, mergePr, REPO });
