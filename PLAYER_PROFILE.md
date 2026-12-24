# 選手個人照片與簡介

選手頁（`pages/player.html`）可以為選手加上個人照片和一段簡介。版面已定案，照阿修那一頁的樣式：

- 電腦版：照片在左欄完整顯示、不裁切，灰色標題列延伸到照片後方。
- 手機版：照片縮成標題列左側的小直幅。
- 沒有登記照片的選手，頁面維持原樣。

---

## 一、跟選手收資料（可直接轉貼給選手）

> 條通盃選手頁可以放你的個人照片和一句自我介紹，請到 https://ttdarts.com/pages/profile.html 自己填寫，或把以下資料傳給主辦：
>
> 1. **隊名和你在聯賽裡的暱稱**（跟賽程、成績表上的一樣）
> 2. **一張照片**
>    - 直式照片最好看（手機直拍就可以），橫式照片會顯得比較小
>    - 會完整顯示，不會裁切，所以請先自己裁好想呈現的範圍
>    - 人臉清楚、不要太暗，傳原圖（LINE 請選「原始畫質」）
>    - 照片上不要有電話、LINE ID 等個人聯絡資訊
> 3. **自我介紹**
>    - 80 字以內，最多三行
>    - 想在哪裡換行，請直接在那裡換行
>    - 不要放電話、LINE ID、地址
>
> 照片和簡介會公開在網站上，提供即代表同意公開。想撤下隨時跟主辦說。

---

## 二、選手自助填表（主要方式）

選手到 **https://ttdarts.com/pages/profile.html** 自己填：

1. 下拉選單選隊伍和暱稱（名單來自 `data/player.json`）
2. 上傳照片：瀏覽器先做第一關審核（必須是圖片、寬度至少 400px），縮到寬 720 再上傳，同時去掉 EXIF（拍攝地點等）
3. 填自我介紹：80 字以內、最多三行
4. 通過 Cloudflare Turnstile 真人驗證後送出

後端 `api/submit-profile.js` 再檢查一次（驗證 Turnstile、確認選手在名單裡、用 sharp 重新轉檔、擋電話和 LINE ID），再把照片和簡介交給 OpenAI 審（`api/_lib/review-profile.js`），然後在 GitHub 開一個 PR：

- **第一次填寫而且審過**：自動 Merge，約 2 分鐘後上線
- **要人確認**：要更新已上線的資料、同一人有另一筆待審、內容有疑慮、OpenAI 出錯。PR 會留著，內文寫原因
- **明顯色情或暴力**：直接退件，不會開 PR

OpenAI 只看內容妥不妥當，不能確認照片是不是本人。

### 要人確認的 PR（主辦或阿修）

1. 到 GitHub 的 Pull requests，標題是「選手資料：隊名 暱稱」，內文有照片和簡介
2. 確認是本人、內容沒問題 → Merge；有問題 → Close
3. Merge 後會**自動部署**（GitHub Actions，約 1～2 分鐘），不用再手動部署。可以到 repo 的 Actions 分頁看進度，紅叉代表失敗，請通知主辦

同一位選手重送，會覆蓋舊資料；只改簡介不傳照片，會保留原本的照片。

### 環境變數（主辦自己在 Vercel 設定，不要貼進 repo 或對話）

| 變數 | 內容 |
|---|---|
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile 的 secret key |
| `GITHUB_TOKEN` | fine-grained token，只限 Fangwentsai/ttdarts，Contents 與 Pull requests 讀寫 |
| `OPENAI_API_KEY` | 跟分紙辨識共用。沒有設定的話，全部留給人審 |

Turnstile 的 site key 是公開值，寫在 `pages/profile.html` 的 `TURNSTILE_SITE_KEY`。

---

## 三、資料結構（手動維護時看）

每位選手兩個檔案，`<id>` = sha256("隊名|暱稱") 的前 12 碼：

- `data/profiles/<id>.json`
- `images/players/<id>.webp`

```json
{
  "team": "普力獅",
  "nick": "阿修",
  "avatar": "../images/players/bc6383facdd3.webp",
  "bio": "第一段\n第二段"
}
```

算 id：

```bash
node -e "console.log(require('./api/submit-profile.js').profileId('普力獅','阿修'))"
```

---

## 四、給 ChatGPT / Codex 的提示詞（阿修維護用）

```text
你在協助維護 TTDarts 條通盃網站（repo：Fangwentsai/ttdarts）的選手照片與簡介。
說明文件在 PLAYER_PROFILE.md，開始前先讀過。

【審核選手送出的資料】
1. 用 gh pr list --search "選手資料" 列出待審核的 PR。
2. 每一筆把隊伍、暱稱、簡介全文、照片連結整理給我看。
3. 幫我檢查並標出疑慮：簡介有沒有電話、LINE ID、地址、髒話或攻擊他人；同一位選手是否有多筆 PR（以最新一筆為準，舊的建議關閉）。
4. 由我決定 merge 或 close，你不要自己 merge。我說可以之後才執行 gh pr merge <編號> --squash --delete-branch。

【手動新增或修改（選手直接傳給我時）】
1. 先 git pull。
2. 到 data/player.json 確認隊名和暱稱完全一致，找不到就停下來問我，不要猜。
3. 用 node -e "console.log(require('./api/submit-profile.js').profileId('<隊名>','<暱稱>'))" 算出 id。
4. 照片：cwebp -q 82 -resize 720 0 <原圖> -o images/players/<id>.webp，不裁切、不加濾鏡。
5. 寫 data/profiles/<id>.json：{ "team", "nick", "avatar": "../images/players/<id>.webp", "bio" }。簡介照原文，換行用 \n，不要潤飾。
6. 不要改任何版面、CSS 或其他程式。
7. 改完給我看變更清單，我確認後再 commit 並 push 到 main，訊息格式「選手資料：<隊名> <暱稱>」。

【安全規定】
- repo 是公開的，電話、LINE ID、地址一律不能上傳。
- 不要把任何 token 或金鑰貼到對話或寫進檔案。
- main 有任何更新（merge 或 push）都會自動部署上線，所以 merge／push 之前一定要確認內容正確。
- merge 或 push 後，用 gh run list --workflow deploy.yml --limit 1 確認部署結果是 success；失敗就把 gh run view --log-failed 的內容給我看，不要自己重試或改設定。
- 不要動 .github/workflows/、.vercelignore、vercel.json、api/ 這些部署和後端檔案。
- 不要 commit credentials.json、.google_token.json、data/private/ 或任何金鑰檔。
```
