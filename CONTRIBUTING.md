# TTDarts 網站協作指南

這份文件給協助維護 **ttdarts.com（條通飛鏢聯賽）** 的夥伴閱讀。
你可以透過 GitHub 修改內容、commit、push 並送出審核；網站的基本架構與系統設定由管理者負責，請不要動。

---

## 1. 網站在哪裡

| 網址 | 用途 |
|---|---|
| https://ttdarts.com | 正式網站 |
| https://dev.ttdarts.com | 測試網站（與正式站同步） |
| https://github.com/Fangwentsai/ttdarts | 原始碼 |

比分、賽程、排名是從聯盟的 Google 試算表即時讀取的。
**比賽結果請直接填在試算表**，不需要改程式碼。

---

## 後台（登錄比賽成績、新增隊員）

後台網址：https://ttdarts.com/pages/admin.html
後台密碼請向管理者索取，**不要寫進 GitHub 上的任何檔案**（這個 repo 是公開的）。
詳細操作請看 [ADMIN_GUIDE.md](ADMIN_GUIDE.md)。

---

## 2. 你可以修改的內容 ✅

| 想做的事 | 修改的檔案 |
|---|---|
| 新增或修改戰報、新聞 | `pages/news.html`（寫法見 [NEWS_REPORT.md](NEWS_REPORT.md)） |
| 修改隊伍介紹、店家資訊、隊員名單 | `pages/shops.html` |
| 更新選手資料 | `data/roster.json`、`data/player.json` |
| 換隊徽 | `images/teams/<隊伍代號>.webp`（256×256，webp 格式） |
| 新增照片、頒獎圖 | `images/` 底下的對應資料夾 |
| 修改規則、關於我們 | `pages/rule.html`、`pages/about.html` |
| 獎項頁 | `pages/awards.html` |

修改 HTML 時，**只改文字、圖片路徑、名單這類內容**，不要改 `<head>`、`<script>`、`<style>` 區塊與 class 名稱。

### 隊伍代號對照

| 隊伍 | 代號 |
|---|---|
| BAR ACE夜間飛行 | bar-ace |
| Dally Bar | dally-bar |
| One9夭夭隊 | one9-yaoyao |
| One9奶奶隊 | one9-nainai |
| 普力獅 | pulishi |
| 夜露思哭 | yelu |
| 普拉斯狼 | pluswolf |
| 老地方棒棒 | laodifang |
| 蜜蜂讚讚讚 | mifeng |

---

## 3. 請不要修改的部分 🚫

以下是網站的基本架構，改錯會讓整個網站壞掉。需要調整請聯絡管理者：

- `index.html`：首頁與整站版型、側邊選單
- `js/`：所有程式邏輯
- `styles/`、`css/`：整站樣式
- `config/`：賽季設定
- `api/`：後端功能
- `scripts/`：管理工具與部署腳本
- `vercel.json`、`package.json`、`package-lock.json`：部署設定
- `.gitignore`

**不要上傳任何帳號、密碼或金鑰類檔案**。也不要把選手的電話、LINE 等聯絡方式放進任何檔案（選手本名可以公開）。

---

## 4. 修改流程（一律送審，不直接改 main）

所有修改都要先開 **Pull Request（PR）**，管理者審核通過後才會合併並上線。
**請不要直接 push 到 `main` 分支。**

### 方法 A：直接在 GitHub 網頁上改（最簡單）

1. 打開 https://github.com/Fangwentsai/ttdarts
2. 找到要改的檔案，點右上角鉛筆圖示 ✏️
3. 修改內容
4. 按 **Commit changes**，在彈出視窗：
   - 說明欄寫清楚改了什麼，例如「第3週戰報」或「普力獅新增隊員 阿凱」
   - 選 **Create a new branch for this commit and start a pull request**
5. 按 **Propose changes** → **Create pull request**
6. 上傳圖片：進到資料夾，點 **Add file → Upload files**，同樣選「建立新分支並開 PR」

### 方法 B：在自己電腦上改

第一次先下載：

```bash
git clone https://github.com/Fangwentsai/ttdarts.git
```

每次修改前，先切回 main 拿最新版，再開一個新分支（名稱自己取，例如 `news-week3`）：

```bash
git checkout main
```

```bash
git pull
```

```bash
git checkout -b news-week3
```

修改完成後：

```bash
git add pages/news.html
```

```bash
git commit -m "第3週戰報"
```

```bash
git push -u origin news-week3
```

push 完，終端機會出現一個連結，打開它按 **Create pull request** 就送審了。

- `git add` 只加你改過的檔案，不要用 `git add .` 一次全加。
- commit 說明請用中文，簡短寫清楚改了什麼。
- 一個 PR 只做一件事（例如一篇戰報），方便審核。

---

## 5. 修改後多久會上線

1. 你開 PR
2. 管理者審核；有問題會在 PR 底下留言，照留言修改後再 commit 到同一個分支即可
3. 審核通過、合併後，由管理者發佈到網站

如果比較急，請在群組通知管理者。
上線後如果看不到更新，請用無痕視窗打開，或按 Ctrl+Shift+R（Mac 為 Cmd+Shift+R）強制重新整理。

---

## 6. 小提醒

- JSON 檔（`data/*.json`）格式很嚴格：逗號、引號、括號都不能少。改完可以貼到 https://jsonlint.com 檢查。
- 圖片請先壓縮再上傳，單張盡量小於 500KB。
- 改壞了沒關係：GitHub 會保留每一次的版本，管理者可以還原。

有任何問題請聯絡管理者。
