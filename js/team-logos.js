/**
 * 首頁賽程用的隊徽裁切設定（NBA 賽程卡的做法：放大、只露出最好認的部分）
 *
 *   zoom  隊徽邊長是卡片高度的幾倍。1 = 整顆放進去，2.5 = 放大到 250%。
 *         以隊名文字為主的大約 1.4~1.9（再大字會被切掉），以吉祥物為主的 2.4 以上
 *   x, y  要對準畫面中央的點，用隊徽寬高的百分比（左上角是 0, 0）
 *   show  露出的內容，給之後調整的人看
 *
 * 圖檔在 images/teams/large/（720px）。新增球隊要加一筆，沒設定的隊伍會顯示隊名文字。
 */
const TEAM_LOGOS = {
    'BAR ACE夜間飛行': { file: 'bar-ace', zoom: 1.85, x: 51, y: 52, show: '「夜間飛行」四個字' },
    'Dally Bar': { file: 'dally-bar', zoom: 1.65, x: 43, y: 43, show: '「Dally」草寫' },
    'One9夭夭隊': { file: 'one9-yaoyao', zoom: 1.8, x: 50, y: 64, show: '貓臉和「夭夭隊」' },
    'One9奈奈隊': { file: 'one9-nainai', zoom: 1.9, x: 50, y: 68, show: '紫色貓和「奈奈隊」' },
    '普力獅': { file: 'pulishi', zoom: 2.4, x: 66, y: 25, show: '戴皇冠的獅子臉' },
    '夜露思哭': { file: 'yelu', zoom: 1.65, x: 50, y: 40, show: '月下狼嚎和隊名' },
    '普拉斯狼': { file: 'pluswolf', zoom: 1.7, x: 43, y: 39, show: '狼臉和「酌燒」' },
    '老地方棒棒': { file: 'laodifang', zoom: 1.4, x: 50, y: 63, show: '乾杯和隊名' },
    '蜜蜂讚讚讚': { file: 'mifeng', zoom: 2.5, x: 64, y: 39, show: '蜜蜂頭部' }
};

// 隊徽圖層；圖上看不到完整隊名，所以保留文字給螢幕報讀器
function teamLogoHtml(team) {
    const t = TEAM_LOGOS[team];
    if (!t) return `<div class="team-name">${team}</div>`;
    return `<div class="team-crop" title="${team}">
        <img src="/images/teams/large/${t.file}.webp" alt="${team}" loading="lazy" decoding="async"
             style="--zoom:${t.zoom};--x:${t.x};--y:${t.y}">
    </div>`;
}
