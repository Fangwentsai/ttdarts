// ==================== 賽季註冊表 ====================
// 全站唯一的賽季設定來源。index.html 與各獨立頁面都會在 main.js / rank.js 之前載入本檔。
//
// 【新增一屆的做法】
//   1. 在 SEASONS 加一筆，並把 CURRENT_SEASON 改成新的屆數
//   2. 複製 pages/scheduleSN.html 與 pages/rankSN.html（只需改標題與 seasonOverride）
//   3. 建立 game_result/seasonN/ 資料夾
//   4. index.html 側邊欄兩個子選單各加一列
//
// 欄位說明
//   startDate — 開打日 YYYY/M/D。Sheets 只填 "M/D" 時用來推算年份，
//               null 代表該屆不補年份（試算表本身已有完整日期）
//   rankRange — 排行榜在 schedule 工作表的欄位範圍
//               O:V（O 排名、P 隊名、Q 勝、R 敗、S 和、T 勝局數、U 勝隊加分、V 總積分）

const DEFAULT_API_KEY = 'AIzaSyDvrSO2DQKL1gWc1cLqTJO_7pdk67LFGKs';

const SEASONS = {
    // TODO(ttdarts): 換成新聯盟的試算表 ID；label / startDate / endDate / groups 依新聯盟填寫。
    // 頁面暫時沿用 scheduleS1 / rankS1 的檔名當範本，確定屆數命名後再改。
    1: {
        sheetId: '1gXWx_QRm_MZkLvrnecBi0x5QpL2XmsoXZXPGYbUD_nc',
        apiKey: DEFAULT_API_KEY,
        label: '第一屆', startDate: '2026/12/08', endDate: '2027/04/20', // 每週二，2/9 農曆年、4/6 清明休賽
        rankRange: 'O:V',
        schedulePage: 'scheduleS1', rankPage: 'rankS1', resultDir: 'season1',
        groups: {},
        // 賽程頁不分組，改成上下半季兩個頁籤（各 36 場）
        scheduleTabs: (function () {
            const t = ['BAR ACE夜間飛行', 'Dally Bar', 'One9夭夭隊', 'One9奈奈隊', '普力獅', '夜露思哭', '普拉斯狼', '老地方棒棒', '蜜蜂讚讚讚'];
            return { '上半季': t, '下半季': t };
        })(),
        halfGames: 36,
        frozenPlayers: {}
    }
};

// 當季屆數：news 頁的「上週戰況／近期比賽」抓這一屆，也決定 "M/D" 日期補哪一年。
//
// ⚠️ 新賽季的頁面可以先建好（scheduleS1 / rankS1 靠自己的 seasonOverride 運作，
//    不受這個值影響），但這個值要等到**新賽季試算表已填入賽程、且賽果資料夾有內容**
//    之後才能切換，否則首頁的戰況區塊會變空白、賽果連結會指向空資料夾。
//

const CURRENT_SEASON = 1;

// 頁面名稱 → 屆數（例如 scheduleS6 → 6、rank → 3）
const PAGE_TO_SEASON = {};
Object.keys(SEASONS).forEach(num => {
    PAGE_TO_SEASON[SEASONS[num].schedulePage] = Number(num);
    PAGE_TO_SEASON[SEASONS[num].rankPage] = Number(num);
});

// 由註冊表推導出舊格式的 CONFIG，維持既有呼叫端不變
const CONFIG = {};
Object.keys(SEASONS).forEach(num => {
    CONFIG[`SEASON${num}`] = {
        SHEET_ID: SEASONS[num].sheetId,
        API_KEY: SEASONS[num].apiKey,
        SEASON_FILTER: String(num),
        season: Number(num)
    };
});

// 從 seasonOverride、頁面名稱或網址解析出屆數，找不到時回傳 null
// 優先順序：override → 頁面名稱 → 網址路徑
function resolveSeasonNumber({ page, override, path } = {}) {
    if (override !== undefined && override !== null && override !== '') {
        const digits = String(override).match(/\d+/);
        if (digits && SEASONS[digits[0]]) return Number(digits[0]);
    }

    if (page && PAGE_TO_SEASON[page]) return PAGE_TO_SEASON[page];

    if (path) {
        // 比對長頁名優先（scheduleS6 要先於 schedule），避免被前綴誤判
        const pages = Object.keys(PAGE_TO_SEASON).sort((a, b) => b.length - a.length);
        const hit = pages.find(name => path.includes(name));
        if (hit) return PAGE_TO_SEASON[hit];
    }

    return null;
}

// 推算某個月份在該屆屬於哪一年。
// 賽季可能跨年（例如 2026/11→2027/2），
// 所以月份小於開打月份的一律算成下一年。
// startDate 為 null 時回傳 null，代表該屆不補年份。
function resolveSeasonYear(season, month) {
    if (!season || !season.startDate) return null;
    const [startYear, startMonth] = season.startDate.split('/').map(Number);
    if (!startYear || !startMonth || !month) return null;
    return month >= startMonth ? startYear : startYear + 1;
}

// 把 "M/D" 補成 "YYYY/M/D"；已含四位數年份或該屆不補年份時原樣回傳
function withSeasonYear(season, dateStr) {
    if (!dateStr || /^\d{4}\//.test(dateStr)) return dateStr;
    const month = parseInt(String(dateStr).split('/')[0], 10);
    const year = resolveSeasonYear(season, month);
    return year ? `${year}/${dateStr}` : dateStr;
}

// 取得某屆的設定；傳入 CONFIG 物件或屆數皆可
function getSeason(seasonOrConfig) {
    if (seasonOrConfig && typeof seasonOrConfig === 'object') {
        return SEASONS[seasonOrConfig.season] || null;
    }
    return SEASONS[seasonOrConfig] || null;
}

console.log(`CONFIG 已載入，共 ${Object.keys(SEASONS).length} 屆，當季為第 ${CURRENT_SEASON} 屆`);

// 給 api/sitemap.js 在伺服器端讀取；瀏覽器沒有 module，不受影響
if (typeof module !== 'undefined') module.exports = { SEASONS, CURRENT_SEASON };
