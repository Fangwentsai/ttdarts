/**
 * 首頁賽程用的隊徽設定（NBA 賽程卡的做法：大圖墊在卡片裡，超出的由外框裁掉）
 *
 *   zoom  隊徽邊長是卡片高度的幾倍。2 = 放大到 200%，上下被卡片裁掉
 *   y     要對準卡片中線的高度，用隊徽高度的百分比（最上面是 0）
 *
 * zoom 2 時看得到一半高度，y 在 25~75 之間上下才不會露白。
 *
 * 原則：人臉和貓不可以被切掉。主角在上、隊名在下的隊徽，降低 zoom 讓兩者都露出來。
 * 圖檔在 images/teams/large/（480px、已去掉外圍底色）。
 * 新增球隊要加一筆，沒設定的隊伍會顯示隊名文字。
 */
const TEAM_LOGOS = {
    'BAR ACE夜間飛行': { file: 'bar-ace', zoom: 2, y: 52 },
    'Dally Bar': { file: 'dally-bar', zoom: 1.9, y: 39 },
    '夜露思哭': { file: 'yelu', zoom: 2, y: 47 },
    '普拉斯狼': { file: 'pluswolf', zoom: 2, y: 40 },
    '蜜蜂讚讚讚': { file: 'mifeng', zoom: 2, y: 45 },
    'One9夭夭隊': { file: 'one9-yaoyao', zoom: 1.45, y: 60 },
    'One9奈奈隊': { file: 'one9-nainai', zoom: 1.45, y: 62 },
    '普力獅': { file: 'pulishi', zoom: 2, y: 25 },
    '老地方棒棒': { file: 'laodifang', zoom: 1.2, y: 47 }
};

function teamLogoHtml(team) {
    const t = TEAM_LOGOS[team];
    if (!t) return `<div class="team-name">${team}</div>`;
    return `<img class="team-logo" src="/images/teams/large/${t.file}.webp" alt="${team}" title="${team}"
        loading="lazy" decoding="async" style="--zoom:${t.zoom};--y:${t.y}">`;
}
