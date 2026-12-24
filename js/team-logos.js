/**
 * 首頁賽程用的隊徽設定（NBA 賽程卡的做法：大圖墊在卡片裡，超出的由外框裁掉）
 *
 * 九隊共用同一個斜向淡出外框（樣式在 index.html 的 .team-logo），圖的邊長是卡片高度的 2 倍；
 * 每隊只調圖在框裡的上下位置。
 *
 *   y   要對準卡片中線的高度，用隊徽高度的百分比（最上面是 0）
 *   zoom  選填，圖的邊長是卡片高度的幾倍，預設 2（普拉斯狼縮小一點，「酌燒」才完整）
 *   bg  圖沒填滿外框時露出的底色，用隊徽本身的底色
 *
 * 對焦的優先順序：吉祥物（含人臉）→ 主視覺 → 隊名。
 * 吉祥物要完整，隊名露不出來沒關係。
 * 圖檔在 images/teams/large/（480px、左右貼齊邊緣）。
 * 新增球隊要加一筆，沒設定的隊伍會顯示隊名文字。
 */
const TEAM_LOGOS = {
    'BAR ACE夜間飛行': { file: 'bar-ace', y: 52, bg: '#0b0d12' },
    'Dally Bar': { file: 'dally-bar', y: 37, bg: '#6f7672' },
    '夜露思哭': { file: 'yelu', y: 25, bg: '#05060f' },
    '普拉斯狼': { file: 'pluswolf', zoom: 1.75, y: 38, bg: '#fff' },
    '蜜蜂讚讚讚': { file: 'mifeng', y: 41, bg: '#0e0d0c' },
    'One9夭夭隊': { file: 'one9-yaoyao', y: 50, bg: '#1a1440' },
    'One9奈奈隊': { file: 'one9-nainai', y: 51, bg: '#14163a' },
    '普力獅': { file: 'pulishi', y: 25, bg: '#120808' },
    '老地方棒棒': { file: 'laodifang', y: 28, bg: '#2a1608' }
};

function teamLogoHtml(team) {
    const t = TEAM_LOGOS[team];
    if (!t) return `<div class="team-name">${team}</div>`;
    return `<div class="team-logo" title="${team}" style="background:${t.bg}">
        <img src="/images/teams/large/${t.file}.webp" alt="${team}" loading="lazy" decoding="async" style="--zoom:${t.zoom || 2};--y:${t.y}">
    </div>`;
}
