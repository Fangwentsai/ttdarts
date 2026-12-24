/**
 * 首頁賽程用的隊徽設定（NBA 賽程卡的做法：大圖墊在卡片裡，超出的由外框裁掉）
 *
 *   zoom  隊徽邊長是卡片高度的幾倍。2 = 放大到 200%，上下被卡片裁掉；1 = 整張
 *   y     要對準卡片中線的高度，用隊徽高度的百分比（最上面是 0）
 *
 * 原則：隊名在中間的放大裁切；隊名在最下面的，裁切會切掉字或主角，所以放整張。
 * 圖檔在 images/teams/large/（480px、已去掉外圍底色）。
 * 新增球隊要加一筆，沒設定的隊伍會顯示隊名文字。
 */
const TEAM_LOGOS = {
    'BAR ACE夜間飛行': { file: 'bar-ace', zoom: 2, y: 52 },
    'Dally Bar': { file: 'dally-bar', zoom: 1.9, y: 39 },
    '夜露思哭': { file: 'yelu', zoom: 2, y: 47 },
    '普拉斯狼': { file: 'pluswolf', zoom: 2, y: 40 },
    '蜜蜂讚讚讚': { file: 'mifeng', zoom: 2, y: 45 },
    'One9夭夭隊': { file: 'one9-yaoyao', zoom: 1, y: 50 },
    'One9奈奈隊': { file: 'one9-nainai', zoom: 1, y: 50 },
    '普力獅': { file: 'pulishi', zoom: 1, y: 50 },
    '老地方棒棒': { file: 'laodifang', zoom: 1, y: 50 }
};

function teamLogoHtml(team) {
    const t = TEAM_LOGOS[team];
    if (!t) return `<div class="team-name">${team}</div>`;
    return `<img class="team-logo${t.zoom <= 1 ? ' whole' : ''}" src="/images/teams/large/${t.file}.webp" alt="${team}" title="${team}"
        loading="lazy" decoding="async" style="--zoom:${t.zoom};--y:${t.y}">`;
}
