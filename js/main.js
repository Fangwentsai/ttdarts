// main.js v2.0 - 已修復季後賽模態窗口衝突問題 (2025-11-19)
// 修复未关闭的模板字符串
// 配置信息
console.log('🚀 main.js v2.0 已載入 - 修復版本');

// ==================== 全局函數：Playoffs 模態窗口 ====================
// 這些函數需要在全局作用域，供 HTML onclick 使用
var scrollPosition = 0;

window.openPlayoffsModal = function () {
    console.log('✅ [main.js] openPlayoffsModal 被調用');
    const modal = document.getElementById('playoffsModal');
    if (!modal) {
        console.log('❌ 找不到 playoffsModal');
        return;
    }

    // 保存當前滾動位置
    scrollPosition = window.pageYOffset || document.documentElement.scrollTop;
    console.log('💾 保存滾動位置:', scrollPosition);

    // 防止背景滾動
    document.body.style.overflow = 'hidden';
    document.body.style.paddingRight = '0px';

    // 顯示模態窗口
    modal.classList.add('visible');

    // ⭐ 關鍵修復：強制保持滾動位置（防止焦點跳動）
    requestAnimationFrame(() => {
        window.scrollTo(0, scrollPosition);
        console.log('✅ Playoffs 模態窗口已打開，滾動位置已鎖定在:', scrollPosition);
    });
};

window.closePlayoffsModal = function () {
    console.log('✅ [main.js] closePlayoffsModal 被調用');
    const modal = document.getElementById('playoffsModal');
    if (!modal) return;

    // 隱藏模態窗口
    modal.classList.remove('visible');

    // 恢復背景滾動
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';

    console.log('✅ Playoffs 模態窗口已關閉，滾動位置保持在:', window.pageYOffset);
};

// ==================== 全局函數：Reward 模態窗口 ====================
window.openRewardModal = function () {
    console.log('✅ [main.js] openRewardModal 被調用');
    const modal = document.getElementById('rewardModal');
    if (!modal) {
        console.log('❌ 找不到 rewardModal');
        return;
    }

    // 保存當前滾動位置
    scrollPosition = window.pageYOffset || document.documentElement.scrollTop;
    console.log('💾 保存滾動位置:', scrollPosition);

    // 防止背景滾動
    document.body.style.overflow = 'hidden';
    document.body.style.paddingRight = '0px';

    // 顯示模態窗口
    modal.classList.add('visible');

    // ⭐ 關鍵修復：強制保持滾動位置（防止焦點跳動）
    requestAnimationFrame(() => {
        window.scrollTo(0, scrollPosition);
        console.log('✅ Reward 模態窗口已打開，滾動位置已鎖定在:', scrollPosition);
    });
};

window.closeRewardModal = function () {
    console.log('✅ [main.js] closeRewardModal 被調用');
    const modal = document.getElementById('rewardModal');
    if (!modal) return;

    // 隱藏模態窗口
    modal.classList.remove('visible');

    // 恢復背景滾動
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';

    console.log('✅ Reward 模態窗口已關閉，滾動位置保持在:', window.pageYOffset);
};

// ESC鍵關閉模態窗口
document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
        const playoffsModal = document.getElementById('playoffsModal');
        const rewardModal = document.getElementById('rewardModal');
        if (playoffsModal && playoffsModal.classList.contains('visible')) {
            window.closePlayoffsModal();
        }
        if (rewardModal && rewardModal.classList.contains('visible')) {
            window.closeRewardModal();
        }
    }
});

console.log('✅ Playoffs 和 Reward 模態窗口函數已註冊到全局');
// 賽季設定（SEASONS / CURRENT_SEASON / CONFIG / resolveSeasonNumber / getSeason）
// 統一定義在 config/config.js，本檔載入前必須先載入該檔。
if (typeof CONFIG === 'undefined') {
    console.error('❌ 找不到 CONFIG，請確認 config/config.js 已在 main.js 之前載入');
}

// 添加一個全局變量來控制是否顯示調試日誌
const DEBUG_MODE = true;

// 定義一個調試日誌函數
function debugLog(...args) {
    if (DEBUG_MODE) {
        console.log(...args);
    }
}

// ==================== 新聞折疊功能 ====================

// 新聞折疊功能
function toggleNews(headerElement) {
    console.log('toggleNews 被調用', headerElement);
    const newsItem = headerElement.parentElement;
    const newsText = newsItem.querySelector('.news-text');

    if (!newsText) return;

    if (newsText.classList.contains('collapsed')) {
        // 展開
        console.log('展開新聞');
        newsText.classList.remove('collapsed');
        newsText.classList.add('expanded');
        headerElement.classList.add('expanded');

        // 檢查是否為歷史賽季歸檔卡片
        const seasonArchiveNum = headerElement.getAttribute('data-season-archive');
        if (seasonArchiveNum && window.loadSeasonArchive) {
            window.loadSeasonArchive(seasonArchiveNum, headerElement);
        }
    } else {
        // 折疊
        console.log('折疊新聞');
        newsText.classList.remove('expanded');
        newsText.classList.add('collapsed');
        headerElement.classList.remove('expanded');
    }
}

// 動態載入舊賽季歷史戰報彙整（收合點擊後才拉取 data/news_sN.html）
window.loadSeasonArchive = async function(seasonNum, headerEl) {
    console.log(`開始非同步載入第 ${seasonNum} 屆歷史戰報...`);
    const contentEl = document.getElementById(`season${seasonNum}ArchiveContent`);
    if (!contentEl) return;

    if (!contentEl.getAttribute('data-loaded')) {
        const isPagesDir = window.location.pathname.includes('/pages/');
        const primaryPath = isPagesDir ? `../data/news_s${seasonNum}.html` : `data/news_s${seasonNum}.html`;
        const fallbackPath = isPagesDir ? `data/news_s${seasonNum}.html` : `../data/news_s${seasonNum}.html`;

        try {
            let res = await fetch(primaryPath);
            if (!res.ok) {
                res = await fetch(fallbackPath);
            }

            if (res.ok) {
                const html = await res.text();
                contentEl.innerHTML = html;
                contentEl.setAttribute('data-loaded', 'true');
                if (typeof initializeNewsToggle === 'function') {
                    initializeNewsToggle();
                }
            } else {
                contentEl.innerHTML = '<div style="padding:15px; text-align:center; color:#0a111d;">⚠️ 歷史戰報檔載入失敗，請重新點擊。</div>';
            }
        } catch (e) {
            console.error(`載入第 ${seasonNum} 屆歷史戰報失敗:`, e);
            contentEl.innerHTML = '<div style="padding:15px; text-align:center; color:#0a111d;">⚠️ 網路異常，請稍後再試。</div>';
        }
    }
};

// 初始化新聞折疊功能
function initializeNewsToggle() {
    console.log('🔄 開始初始化新聞折疊功能');
    console.log('當前頁面 URL:', window.location.href);
    console.log('當前頁面內容區域:', document.getElementById('contentArea'));

    // 檢查是否在正確的頁面
    const contentArea = document.getElementById('contentArea');
    if (!contentArea) {
        console.log('❌ 找不到 contentArea，初始化失敗');
        return;
    }

    // 等待一下確保 DOM 完全載入
    setTimeout(() => {
        console.log('⏳ 延遲後開始初始化...');

        // 查詢新聞標題
        const newsHeaders = document.querySelectorAll('.news-header');
        console.log('🔍 找到新聞標題數量:', newsHeaders.length);

        if (newsHeaders.length === 0) {
            console.log('❌ 沒有找到任何新聞標題，可能頁面還未載入完成');
            // 再試一次，從 contentArea 內部查找
            const contentNewsHeaders = contentArea.querySelectorAll('.news-header');
            console.log('🔍 從 contentArea 查找到新聞標題數量:', contentNewsHeaders.length);
            if (contentNewsHeaders.length === 0) {
                return;
            }
            // 使用從 contentArea 找到的標題
            contentNewsHeaders.forEach((header, index) => {
                if (header.hasAttribute('data-toggle-bound')) return;
                header.setAttribute('data-toggle-bound', 'true');

                console.log(`🖱️ 為第${index + 1}個新聞標題添加點擊事件`);
                header.addEventListener('click', function (event) {
                    console.log(`🖱️ 點擊了第${index + 1}個新聞標題`, event);
                    event.preventDefault();
                    event.stopPropagation();
                    toggleNews(this);
                });
                header.style.cursor = 'pointer';
                header.style.userSelect = 'none';
            });

            // 不再自動展開第一篇新聞
            console.log('📰 新聞折疊功能設置完成，等待用戶手動點擊');
            return;
        }

        newsHeaders.forEach((header, index) => {
            if (header.hasAttribute('data-toggle-bound')) return;
            header.setAttribute('data-toggle-bound', 'true');

            console.log(`🖱️ 為第${index + 1}個新聞標題添加點擊事件`);
            header.addEventListener('click', function (event) {
                console.log(`🖱️ 點擊了第${index + 1}個新聞標題`, event);
                event.preventDefault();
                event.stopPropagation();
                toggleNews(this);
            });
            header.style.cursor = 'pointer';
            header.style.userSelect = 'none'; // 防止文字選取
        });

        // 不再自動展開第一篇新聞
        console.log('📰 新聞折疊功能設置完成，等待用戶手動點擊');

        console.log('✅ 新聞折疊功能初始化完成');
    }, 200);
}

// 比賽區塊折疊切換功能
function toggleMatches(headerElement) {
    console.log('toggleMatches 被調用', headerElement);
    const matchesItem = headerElement.parentElement;
    const matchesContent = matchesItem.querySelector('.matches-content');

    if (!matchesContent) {
        console.error('找不到比賽內容區域');
        return;
    }

    const isExpanded = matchesContent.classList.contains('expanded');
    console.log('當前展開狀態:', isExpanded);

    if (isExpanded) {
        // 收合
        console.log('收合比賽內容');
        matchesContent.classList.remove('expanded');
        matchesContent.classList.add('collapsed');
        headerElement.classList.remove('expanded');
    } else {
        // 展開
        console.log('展開比賽內容');
        matchesContent.classList.remove('collapsed');
        matchesContent.classList.add('expanded');
        headerElement.classList.add('expanded');
    }
}

// 初始化比賽折疊功能
function initializeMatchesToggle() {
    console.log('🔄 開始初始化比賽折疊功能');

    // 等待一下確保 DOM 完全載入
    setTimeout(() => {
        console.log('⏳ 延遲後開始初始化比賽折疊...');

        const matchesHeaders = document.querySelectorAll('.matches-header');
        console.log('🔍 找到比賽標題數量:', matchesHeaders.length);

        if (matchesHeaders.length === 0) {
            console.log('❌ 沒有找到任何比賽標題');
            return;
        }

        matchesHeaders.forEach((header, index) => {
            console.log(`🖱️ 為第${index + 1}個比賽標題添加點擊事件`);
            header.addEventListener('click', function (event) {
                console.log(`🖱️ 點擊了第${index + 1}個比賽標題`, event);
                event.preventDefault();
                event.stopPropagation();
                toggleMatches(this);
            });
            header.style.cursor = 'pointer';
            header.style.userSelect = 'none';
        });

        console.log('🏆 比賽折疊功能設置完成，等待用戶手動點擊');
        console.log('✅ 比賽折疊功能初始化完成');
    }, 300);
}

// 調試輸出
// console.log('CONFIG 對象已加載');
// console.log('CONFIG.SEASON3:', CONFIG.SEASON3);
// console.log('CONFIG.SEASON4:', CONFIG.SEASON4);

// 頁面載入完成後自動初始化
document.addEventListener('DOMContentLoaded', function () {
    console.log('=== DOMContentLoaded 事件觸發 ===');
    console.log('當前頁面路徑:', window.location.pathname);
    console.log('seasonOverride:', typeof seasonOverride !== 'undefined' ? seasonOverride : '未定義');

    // 檢查是否為獨立的賽程頁面（非 SPA 進入，直接開檔案）
    const currentPath = window.location.pathname;
    const seasonNum = resolveSeasonNumber({ path: currentPath });
    const season = getSeason(seasonNum);

    if (season && currentPath.includes(`${season.schedulePage}.html`)) {
        console.log(`檢測到獨立的 ${season.schedulePage}.html 頁面，開始載入${season.label}資料`);
        // 確保 seasonOverride 已設定
        if (typeof seasonOverride === 'undefined') {
            window.seasonOverride = `s${seasonNum}`;
        }
        // 延遲執行以確保所有腳本都已載入
        setTimeout(() => {
            loadScheduleData(season.schedulePage);
        }, 500);
    }
});

// 漢堡選單處理
function setupHamburgerMenu() {
    const hamburger = document.querySelector('.hamburger-btn');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.querySelector('.overlay');

    function closeAllSubmenus() {
        document.querySelectorAll('.sidebar-submenu').forEach(menu => {
            menu.classList.remove('active');
            if (menu.previousElementSibling) {
                menu.previousElementSibling.classList.remove('active');
            }
        });
    }

    if (hamburger && sidebar) {
        hamburger.addEventListener('click', () => {
            const isClosing = sidebar.classList.contains('active');
            hamburger.classList.toggle('active');
            sidebar.classList.toggle('active');
            document.body.classList.toggle('menu-open');
            if (overlay) {
                overlay.classList.toggle('active');
            }

            // 如果是關閉側邊欄，同時關閉所有子目錄
            if (isClosing) {
                closeAllSubmenus();
            }
        });

        // 點側邊欄以外任何地方都關閉
        document.addEventListener('click', e => {
            if (!sidebar.classList.contains('active')) return;
            if (sidebar.contains(e.target) || hamburger.contains(e.target)) return;
            hamburger.classList.remove('active');
            sidebar.classList.remove('active');
            if (overlay) overlay.classList.remove('active');
            document.body.classList.remove('menu-open');
            closeAllSubmenus();
        });

        // 點擊遮罩層時關閉側邊欄
        if (overlay) {
            overlay.addEventListener('click', () => {
                hamburger.classList.remove('active');
                sidebar.classList.remove('active');
                overlay.classList.remove('active');
                document.body.classList.remove('menu-open');
                closeAllSubmenus();
            });
        }
    }
}

// 設置導航
function setupNavigation() {
    document.querySelectorAll('.sidebar-btn').forEach(button => {
        button.addEventListener('click', function (e) {
            const page = this.dataset.page;
            const submenu = this.nextElementSibling;
            const anchor = this.dataset.anchor;

            // 檢查是否有子選單
            if (submenu && submenu.classList.contains('sidebar-submenu')) {
                e.preventDefault(); // 阻止頁面切換

                // 關閉其他所有子選單
                document.querySelectorAll('.sidebar-submenu').forEach(menu => {
                    if (menu !== submenu) {
                        menu.classList.remove('active');
                        menu.previousElementSibling.classList.remove('active');
                    }
                });

                // 切換當前子選單
                this.classList.toggle('active');
                submenu.classList.toggle('active');
            } else if (page) {
                // 如果是一般按鈕，載入對應頁面
                loadContent(page, anchor);
                // 關閉側邊欄和所有子選單
                closeSidebar();
            }
        });
    });

    // 子選單項目的點擊事件
    document.querySelectorAll('.submenu-item').forEach(item => {
        item.addEventListener('click', function (e) {
            e.preventDefault();
            const page = this.dataset.page;
            const anchor = this.dataset.anchor;
            if (page) {
                loadContent(page, anchor);
                // 關閉側邊欄和所有子選單
                closeSidebar();
            }
        });
    });
}

// 關閉側邊欄和所有子選單的函數
function closeSidebar() {
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.querySelector('.overlay');
    const hamburger = document.querySelector('.hamburger-btn');

    if (sidebar) sidebar.classList.remove('active');
    if (overlay) overlay.classList.remove('active');
    if (hamburger) hamburger.classList.remove('active');
    document.body.classList.remove('menu-open');

    // 關閉所有子選單
    document.querySelectorAll('.sidebar-submenu').forEach(menu => {
        menu.classList.remove('active');
        if (menu.previousElementSibling) {
            menu.previousElementSibling.classList.remove('active');
        }
    });
}

// 載入內容
async function loadContent(page, anchor = null, pushState = true) {
    debugLog('loadContent 開始:', { page, anchor, pushState });
    const contentArea = document.getElementById('contentArea');
    if (!contentArea) return;

    // 停止照片輪播（如果有的話）
    stopCarouselOnPageChange();

    // 顯示載入中
    contentArea.innerHTML = '<div class="loading">載入中...</div>';

    // 移除所有預加載的CSS樣式表
    document.querySelectorAll('link[data-preload="true"]').forEach(link => {
        document.head.removeChild(link);
    });

    // 預加載當前頁面所需資源
    await preloadResources(page);

    // 構建頁面路徑 (強制清除快取)
    const timestamp = new Date().getTime();
    const pagePath = `pages/${page}.html?v=${timestamp}`;
    debugLog('準備載入頁面:', pagePath);

    // 讀取頁面內容
    fetch(pagePath)
        .then(response => {
            if (!response.ok) {
                throw new Error('頁面載入失敗');
            }
            return response.text();
        })
        .then(html => {
            contentArea.innerHTML = html;
            debugLog('頁面內容已載入');

            // 確保標題顏色保持白色
            const mainTitle = document.querySelector('.main-title');
            if (mainTitle) {
                mainTitle.style.color = 'white';
            }

            // 根據頁面類型載入不同的數據
            let dataLoadPromise = Promise.resolve();
            if (page === 'news') {
                dataLoadPromise = loadNewsData().then(() => {
                    // 初始化新聞和比賽的折疊功能
                    console.log('📰 新聞頁面載入完成，準備初始化折疊功能');
                    setTimeout(() => {
                        initializeNewsToggle();
                        initializeMatchesToggle();
                        initializePhotoCarousel();
                    }, 300);
                });
            }
            else if (page === 'rule') {
                dataLoadPromise = loadRuleData();
            }
            else if (Object.values(SEASONS).some(s => s.rankPage === page)) {
                dataLoadPromise = loadRankData(page);
            }
            else if (Object.values(SEASONS).some(s => s.schedulePage === page)) {
                dataLoadPromise = loadScheduleData(page);
            }
            else if (page === 'awards') {
                dataLoadPromise = initializeAwardsPage();
            }

            // 等待數據載入完成後再處理錨點
            dataLoadPromise.then(() => {
                debugLog('數據載入完成，準備處理錨點');
                // 如果有錨點，滾動到對應位置
                if (anchor) {
                    debugLog('開始處理錨點:', anchor);
                    const scrollToAnchor = () => {
                        const element = document.getElementById(anchor);
                        debugLog('尋找錨點元素:', {
                            anchor,
                            elementFound: !!element,
                            elementTop: element?.offsetTop,
                            elementId: element?.id,
                            elementHTML: element?.outerHTML
                        });

                        if (element) {
                            // 參賽隊伍頁是可展開的卡片，從側欄點隊名就直接展開那一隊
                            if (element.tagName === 'DETAILS') element.open = true;
                            // 只計算真正固定在頂部的元素
                            const fixedElements = Array.from(document.querySelectorAll('header, nav, .fixed-top')).filter(el =>
                                window.getComputedStyle(el).position === 'fixed' &&
                                window.getComputedStyle(el).top === '0px'
                            );

                            // 計算固定元素的總高度
                            const totalFixedHeight = fixedElements.reduce((total, el) => {
                                const rect = el.getBoundingClientRect();
                                return total + (rect.height || 0);
                            }, 0);

                            // 獲取元素的絕對位置
                            let elementPosition = 0;
                            let currentElement = element;

                            while (currentElement) {
                                elementPosition += currentElement.offsetTop;
                                currentElement = currentElement.offsetParent;
                            }

                            // 計算最終滾動位置，額外扣除 65px
                            const scrollPosition = Math.max(0, elementPosition - totalFixedHeight - 65);

                            debugLog('計算滾動位置:', {
                                elementPosition,
                                totalFixedHeight,
                                extraOffset: 65,
                                finalScrollPosition: scrollPosition,
                                fixedElements: fixedElements.length,
                                fixedElementsList: fixedElements.map(el => el.tagName),
                                windowScrollY: window.scrollY,
                                windowInnerHeight: window.innerHeight
                            });

                            window.scrollTo({
                                top: scrollPosition,
                                behavior: 'smooth'
                            });
                            return true;
                        }
                        return false;
                    };

                    // 嘗試多次滾動，確保元素已經載入
                    let attempts = 0;
                    const maxAttempts = 10;
                    const tryScroll = () => {
                        debugLog(`嘗試滾動 第 ${attempts + 1} 次`);
                        if (scrollToAnchor() || attempts >= maxAttempts) {
                            debugLog(attempts >= maxAttempts ? '達到最大嘗試次數' : '成功找到並滾動到錨點');
                            return;
                        }
                        attempts++;
                        setTimeout(tryScroll, 100);
                    };

                    setTimeout(tryScroll, 100);
                }
            });

            // 更新瀏覽器歷史記錄
            if (pushState) {
                // 如果是預設頁面(news)且沒有anchor，不添加hash
                if (page === 'news' && !anchor) {
                    debugLog('預設頁面，不添加hash');
                    history.pushState({ page, anchor }, '', window.location.pathname);
                } else {
                    const url = anchor ? `#${page}/${anchor}` : `#${page}`;
                    debugLog('更新瀏覽器歷史:', url);
                    history.pushState({ page, anchor }, '', url);
                }
            }
        })
        .catch(error => {
            debugLog('載入頁面時發生錯誤:', error);
            contentArea.innerHTML = `<div class="error-message">載入失敗: ${error.message}</div>`;
        });
}

// 更新按鈕狀態
function updateButtonStates(page) {
    document.querySelectorAll('.nav-btn, .sidebar-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.page === page);
    });
}

// 顯示錯誤信息
function showError(message) {
    const contentArea = document.getElementById('contentArea');
    contentArea.innerHTML = `
        <div class="error-message">
            載入失敗，請稍後再試
            <br>
            錯誤訊息：${message}
        </div>
    `;
}

// ========== Google Sheets 新聞頁面數據加載與渲染 ========== //

// 解析日期，支援多種格式：YYYY/M/D, M/D, MM/DD
function parseDate(dateStr) {
    if (!dateStr) return null;
    let parts;
    if (dateStr.includes('/')) {
        parts = dateStr.split('/');
    } else if (dateStr.includes('-')) {
        parts = dateStr.split('-');
    } else if (dateStr.includes('.')) {
        parts = dateStr.split('.');
    } else {
        debugLog('無法解析日期格式:', dateStr);
        return null;
    }
    if (parts.length < 2) {
        debugLog('日期格式不完整:', dateStr);
        return null;
    }

    let year, month, day;

    if (parts.length === 2) {
        // 格式：M/D 或 MM/DD，補上當季年份（跨年賽季依月份判斷）
        year = resolveSeasonYear(SEASONS[CURRENT_SEASON], parseInt(parts[0], 10));
        month = parseInt(parts[0], 10) - 1;
        day = parseInt(parts[1], 10);
    } else if (parts.length === 3) {
        // 格式：YYYY/M/D 或 M/D/YYYY
        if (parts[0].length === 4) {
            // YYYY/M/D 格式
            year = parseInt(parts[0], 10);
            month = parseInt(parts[1], 10) - 1;
            day = parseInt(parts[2], 10);
        } else {
            // M/D/YYYY 格式
            year = parseInt(parts[2], 10);
            month = parseInt(parts[0], 10) - 1;
            day = parseInt(parts[1], 10);
        }
    }

    if (isNaN(year) || isNaN(month) || isNaN(day)) {
        debugLog('日期解析失敗:', dateStr);
        return null;
    }

    return new Date(year, month, day);
}

function generateMatchesHTML(matches) {
    if (matches.length === 0) {
        return '<p>沒有比賽數據</p>';
    }

    // 生成唯一的ID，用於事件綁定
    const uniqueId = 'matches-' + Math.random().toString(36).substr(2, 9);

    const matchesByDate = {};
    for (const match of matches) {
        if (!matchesByDate[match.date]) {
            matchesByDate[match.date] = [];
        }
        matchesByDate[match.date].push(match);
    }

    let html = `<div id="${uniqueId}">`;
    for (const date in matchesByDate) {
        html += `
            <div class="matches-container">
        `;
        for (const match of matchesByDate[date]) {
            // 判斷比賽是否已完成（有分數）
            const hasScores = match.score1 || match.score2;
            // 提取比賽編號，確保正確格式化
            let gameNumber = match.gameCode.replace(/^[Gg]/, '');

            // 生成比賽結果頁面的URL（news 頁一律顯示當季）
            const gameResultPath = match.resultUrl || `game_result/${SEASONS[CURRENT_SEASON].resultDir}/g${gameNumber}.html`;

            // 如果有分數，添加可點擊的類和數據屬性
            // 未打比賽：檢查日期，比賽隔天起不顯示預覽
            let showPreview = false;
            if (!hasScores && match.date) {
                const matchDate = parseDate(match.date);
                // 到隔天早上 6 點才換日：比賽常打過午夜，LIVE 要還點得到
                const today = new Date(Date.now() - 6 * 3600000);
                today.setHours(0, 0, 0, 0);
                if (matchDate && matchDate >= today) {
                    showPreview = true;
                }
            }
            const dataAttr = hasScores
                ? `data-game-url="${gameResultPath}"`
                : showPreview ? `data-team1="${match.team2}" data-team2="${match.team1}" data-game="${match.gameCode}" data-date="${withSeasonYear(SEASONS[CURRENT_SEASON], match.date)}"` : '';
            const clickableClass = hasScores
                ? 'clickable-match'
                : showPreview ? 'clickable-match preview-match' : '';

            // 季後賽場次（config 的 playoffFrom 起）給不同底色，和例行賽一眼分得開
            const pf = SEASONS[CURRENT_SEASON].playoffFrom;
            const isPlayoff = pf && parseInt(gameNumber, 10) >= pf;

            html += `
                <div class="match ${clickableClass}${isPlayoff ? ' playoff-match' : ''}" ${dataAttr}>
                    <div class="match-header">
                        <span class="match-code">${match.gameCode}</span>
                        <span class="match-venue${showPreview ? ' venue-big' : ''}">${match.venue ? `<b>HOME</b> <span>${match.venue}</span>` : ''}</span>
                    </div>
                    <div class="match-teams">
                        <div class="team team1">
                            ${teamLogoHtml(match.team2)}
                            <div class="score${+match.score2 < +match.score1 ? ' score-lose' : ''}">${match.score2 || ''}</div>
                        </div>
                        <div class="vs">${showPreview && match.venue ? '' : `<span class="vs-label${showPreview ? ' vs-big' : ''}">vs</span>`}</div>
                        <div class="team team2">
                            ${teamLogoHtml(match.team1)}
                            <div class="score${+match.score1 < +match.score2 ? ' score-lose' : ''}">${match.score1 || ''}</div>
                        </div>
                    </div>
                </div>
            `;
        }
        html += `</div>`;
    }
    html += `</div>`;

    // 添加特定於比賽顯示的CSS樣式
    if (!document.getElementById('match-style')) {
        const style = document.createElement('style');
        style.id = 'match-style';
        style.textContent = `
            .match {
                background-color: #f8f9fa;
                border-radius: 8px;
                margin-bottom: 10px;
                padding: 10px 14px;
                box-shadow: 0 1px 3px rgba(0,0,0,0.06);
                border: 1px solid #eaeaea;
            }
            
            /* 季後賽場次：淡紅底，和例行賽一眼分得開 */
            .match.playoff-match {
                background-color: #fbf6e9;
                border-color: #fbf6e9;
            }

            .clickable-match.playoff-match:hover {
                background-color: #fbf6e9;
            }

            .clickable-match {
                cursor: pointer;
                transition: all 0.15s ease;
            }
            
            .clickable-match:hover {
                background-color: #f1f3f5;
                transform: translateY(-1px);
                box-shadow: 0 2px 6px rgba(0,0,0,0.12);
            }
            
            .match-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 4px;
                font-size: 13px;
                color: #666;
                line-height: 1.2;
            }
            
            .match-code {
                font-weight: bold;
                color: #333;
                font-size: 13px;
            }
            
            .match-venue {
                font-style: italic;
                color: #777;
                font-size: 12px;
            }
            
            .match-teams {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 0;
            }
            
            .team {
                display: flex;
                flex-direction: row;
                align-items: center;
                width: 42%;
            }
            
            .team1 {
                justify-content: flex-start;
                text-align: left;
            }
            
            .team2 {
                justify-content: flex-end;
                text-align: right;
            }
            
            .team-name {
                font-weight: bold;
                font-size: 15px;
                margin-bottom: 0;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                max-width: 100%;
                letter-spacing: -0.2px;
                color: #212529;
            }
            
            .score {
                font-size: 18px;
                font-weight: bold;
                color: #101a2c;
                line-height: 1;
            }
            
            .vs {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                padding: 0 4px;
                flex-shrink: 0;
                line-height: 1;
                margin-top: -3px;
            }


            .vs-label {
                font-size: 12.5px;
                font-weight: 700;
                color: #888;
                line-height: 1;
            }

            /* 手機版 (600px 以下) 配置：六場賽程剛好填滿第一頁面 */
            @media screen and (max-width: 600px) {
                .match {
                    margin-bottom: 6px;
                    padding: 7px 10px;
                    border-radius: 7px;
                }

                .match-header {
                    margin-bottom: 3px;
                    font-size: 12px;
                }

                .match-code {
                    font-size: 12.5px;
                }

                .match-venue {
                    font-size: 11.5px;
                }

                .team-name {
                    font-size: 13.5px;
                }

                .score {
                    font-size: 16.5px;
                }

                .vs {
                    margin-top: -5px;
                }


                .vs-label {
                    font-size: 11px;
                }
            }
            
            .match-date {
                margin-top: 15px;
                margin-bottom: 8px;
                position: relative;
            }
            
            .date {
                font-weight: bold;
                color: #333;
                background-color: #f0f0f0;
                padding: 3px 10px;
                border-radius: 4px;
            }
        `;
        document.head.appendChild(style);
    }

    // 使用不同的方法绑定事件，确保HTML插入DOM后能正确绑定
    const bindEvents = function () {
        const container = document.getElementById(uniqueId);
        if (!container) {
            console.log('找不到比賽容器:', uniqueId);
            return;
        }

        // 為所有可點擊的比賽添加事件
        const clickableMatches = container.querySelectorAll('.clickable-match');
        console.log('找到可點擊比賽數:', clickableMatches.length);

        clickableMatches.forEach(match => {
            // 移除舊事件監聽器（如果有）
            const newMatch = match.cloneNode(true);
            match.parentNode.replaceChild(newMatch, match);

            newMatch.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                const gameUrl = this.getAttribute('data-game-url');
                if (gameUrl) {
                    // 已完成的比賽：打開比賽結果
                    console.log('點擊比賽, URL:', gameUrl);
                    showMatchDetails(gameUrl);
                } else if (this.classList.contains('preview-match')) {
                    // 未完成的比賽：打開名單預覽
                    const team1 = this.getAttribute('data-team1');
                    const team2 = this.getAttribute('data-team2');
                    console.log('點擊預覽比賽:', team1, 'vs', team2);
                    if (typeof openMatchPreview === 'function') {
                        openMatchPreview(team1, team2, this.getAttribute('data-game'));
                    }
                }
            });
        });
    };

    // 使用MutationObserver确保DOM更新后绑定事件
    window.setTimeout(function () {
        bindEvents();

        // 安排多次重试绑定，确保在各种情况下都能成功
        setTimeout(bindEvents, 500);
        setTimeout(bindEvents, 1000);
    }, 0);

    return html;
}

function parseScheduleData(values, season = 'SEASON4') {
    debugLog('開始解析 schedule 工作表數據，季度:', season);
    debugLog('數據行數:', values.length);
    const result = [];

    for (let i = 0; i < values.length; i++) {
        const row = values[i];
        if (!row || row.length < 6) continue;

        // 統一的欄位解析：A=遊戲編號, B=日期, C=客場隊伍, D=客場分數, E=vs, F=主場分數, G=主場隊伍, H=比賽地點
        const gameCode = row[0];
        if (gameCode && typeof gameCode === 'string' && gameCode.startsWith('G') && row[1]) {
            debugLog(`處理比賽 (${season}): ${gameCode} - ${row[1]}`);
            debugLog(`${season} 解析 - C欄(客隊):`, row[2], 'D欄(客隊分數):', row[3], 'F欄(主隊分數):', row[5], 'G欄(主隊):', row[6]);
            result.push({
                gameCode: gameCode,
                date: row[1] || '',
                team1: (row[2] || '').replace(/\r?\n|\r/g, ""),  // C欄：客場隊伍
                score1: row[3] || '',  // D欄：客場分數
                vs: row[4] || 'vs',    // E欄：vs
                score2: row[5] || '',  // F欄：主場分數
                team2: (row[6] || '').replace(/\r?\n|\r/g, ""),   // G欄：主場隊伍
                venue: row[7] || ''    // H欄：比賽地點
            });
        }
    }
    debugLog(`共解析出 ${result.length} 場比賽`);
    return result;
}

function displayMatches(matches) {
    debugLog('開始處理並顯示比賽數據，總數據條數:', matches.length);
    const today = new Date();
    debugLog('當前日期:', today.toISOString().split('T')[0]);
    const lastWeekMatches = [];
    const upcomingMatches = [];

    // 先找出所有過去的比賽，按日期排序
    const pastMatches = [];
    for (const match of matches) {
        if (!match.date) {
            debugLog('跳過沒有日期的比賽:', match);
            continue;
        }
        const matchDate = parseDate(match.date);
        if (!matchDate) {
            debugLog('無法解析日期:', match.date, '跳過此比賽:', match);
            continue;
        }
        debugLog('比賽日期:', match.date, '解析為:', matchDate.toISOString().split('T')[0]);
        const diffTime = matchDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        debugLog('比賽與今天相差天數:', diffDays);

        if (diffDays < 0) {
            // 過去的比賽
            pastMatches.push({ ...match, diffDays, matchDate });
        } else if (diffDays >= 0 && diffDays <= 14) {
            // 未來 14 天的比賽
            debugLog('分類為近期比賽:', match);
            upcomingMatches.push(match);
        } else {
            debugLog('不在顯示範圍內的比賽:', match);
        }
    }

    // 將過去的比賽按日期降序排列（最近的在前）
    pastMatches.sort((a, b) => b.matchDate - a.matchDate);

    // 只顯示最近一場比賽日的所有比賽
    if (pastMatches.length > 0) {
        const mostRecentDate = pastMatches[0].matchDate;
        const mostRecentDateStr = mostRecentDate.toISOString().split('T')[0];

        for (const match of pastMatches) {
            const matchDateStr = match.matchDate.toISOString().split('T')[0];
            if (matchDateStr === mostRecentDateStr) {
                debugLog('分類為上週比賽:', match);
                lastWeekMatches.push(match);
            }
        }
    }

    // 按日期排序，確保最近的日期排在前面
    lastWeekMatches.sort((a, b) => {
        const dateA = parseDate(a.date);
        const dateB = parseDate(b.date);
        return dateB - dateA; // 降序排列，最近的日期在前
    });

    // 按日期排序，確保最近的日期排在前面
    upcomingMatches.sort((a, b) => {
        const dateA = parseDate(a.date);
        const dateB = parseDate(b.date);
        return dateA - dateB; // 升序排列，最近的日期在前
    });

    debugLog('上週比賽總數:', lastWeekMatches.length);
    debugLog('近期比賽總數:', upcomingMatches.length);
    const lastWeekContent = document.getElementById('lastWeekMatchesContent');
    if (lastWeekContent) {
        if (lastWeekMatches.length > 0) {
            lastWeekContent.innerHTML = generateMatchesHTML(lastWeekMatches);
            debugLog('上週戰況已更新');

            // 更新上週戰況的日期顯示
            const lastWeekDate = lastWeekMatches.length > 0 ? lastWeekMatches[0].date : '上週';
            const lastWeekDateElement = document.getElementById('lastWeekDate');
            if (lastWeekDateElement) {
                lastWeekDateElement.textContent = lastWeekDate || '上週';
            }
        } else {
            lastWeekContent.innerHTML = '<p>無上週比賽數據</p>';
            debugLog('無上週比賽數據');
        }
    } else {
        console.error('找不到上週戰況容器元素');
    }
    const upcomingContent = document.getElementById('upcomingMatchesContent');
    if (upcomingContent) {
        if (upcomingMatches.length > 0) {
            // 只顯示最近一個比賽日的所有比賽
            const firstMatchDate = upcomingMatches[0].date;
            const sameDateMatches = upcomingMatches.filter(match => match.date === firstMatchDate);
            upcomingContent.innerHTML = generateMatchesHTML(sameDateMatches);
            debugLog('近期比賽已更新，顯示', sameDateMatches.length, '場比賽（日期:', firstMatchDate, '）');

            // 更新近期比賽的日期顯示
            const upcomingDate = firstMatchDate || '本週';
            const upcomingDateElement = document.getElementById('upcomingDate');
            if (upcomingDateElement) {
                upcomingDateElement.textContent = upcomingDate || '本週';
            }
        } else {
            upcomingContent.innerHTML = '<p>無近期比賽數據</p>';
            debugLog('無近期比賽數據');
        }
    } else {
        console.error('找不到近期比賽容器元素');
    }
}

async function loadMatches() {
    if (window.initUserNav) initUserNav();
    try {
        debugLog('開始從 Google Sheets 載入比賽數據...');
        const sheetId = CONFIG[`SEASON${CURRENT_SEASON}`].SHEET_ID;
        const apiKey = CONFIG[`SEASON${CURRENT_SEASON}`].API_KEY;
        debugLog('使用的 Google Sheets ID:', sheetId);
        // debugLog('使用的 API Key:', apiKey); // 已註釋：隱藏敏感資訊
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/schedule!A:H?key=${apiKey}`;
        // debugLog('請求的 URL:', url); // 已註釋：隱藏敏感資訊
        const response = await fetch(url);
        debugLog('fetch 響應狀態:', response.status);
        if (!response.ok) {
            throw new Error(`Google Sheets API 錯誤: ${response.status}`);
        }
        const jsonData = await response.json();
        debugLog('獲取到的 JSON 數據:', jsonData);
        if (!jsonData.values || jsonData.values.length === 0) {
            throw new Error('Google Sheets 數據為空');
        }
        const data = parseScheduleData(jsonData.values.slice(1), `SEASON${CURRENT_SEASON}`); // 跳過標題行
        debugLog('解析後的比賽數據:', data);
        if (data.length === 0) {
            showDemoMatches();
            return;
        }
        displayMatches(data);
        if (window.initLive) initLive();
    } catch (error) {
        console.error('載入比賽時發生錯誤:', error);
        if (showDemoMatches()) return;
        const lastWeekContent = document.getElementById('lastWeekMatchesContent');
        const upcomingContent = document.getElementById('upcomingMatchesContent');
        if (lastWeekContent) {
            lastWeekContent.innerHTML = `<p>載入數據時發生錯誤: ${error.message}</p>`;
        }
        if (upcomingContent) {
            upcomingContent.innerHTML = `<p>載入數據時發生錯誤: ${error.message}</p>`;
        }
    }
}

// 賽程還沒排之前，近期比賽先放鳳凰 11/17 三場的示範賽果（game_result/season1/demo/），
// 讓隊伍先看到賽果頁長什麼樣。賽程表有資料之後就不會走到這裡。
const DEMO_MATCHES = [
    { date: '11/17', gameCode: '示範', venue: '喨場炭燒酒饌', team1: '夜露思哭', score1: '14', team2: '普隆宮山曉', score2: '3', resultUrl: 'game_result/season1/demo/demo1.html' },
    { date: '11/17', gameCode: '示範', venue: '酌燒 串燒酒食', team1: '普龍制霸', score1: '6', team2: '蜜蜂讚讚讚', score2: '11', resultUrl: 'game_result/season1/demo/demo2.html' },
    { date: '11/17', gameCode: '示範', venue: 'Dally Bar', team1: 'Dally Bar', score1: '7', team2: 'sixth', score2: '10', resultUrl: 'game_result/season1/demo/demo3.html' },
];
function showDemoMatches() {
    const upcoming = document.getElementById('upcomingMatchesContent');
    const lastWeek = document.getElementById('lastWeekMatchesContent');
    if (!upcoming) return false;
    const date = document.getElementById('upcomingDate');
    if (date) date.textContent = '11/17 示範';
    upcoming.innerHTML = '<p style="font-size:12px;color:#888;margin:0 0 8px;">賽程公布前，先以鳳凰 11/17 的實際賽果示範，點比賽看詳細</p>'
        + generateMatchesHTML(DEMO_MATCHES);
    if (lastWeek) lastWeek.innerHTML = '<p>賽季尚未開始</p>';
    return true;
}

// 修改 loadNewsData，載入頁面時自動抓取 Google Sheets 賽事與動態排行榜
async function loadNewsData() {
    try {
        await loadMatches();
        await loadNewsRankings();
    } catch (error) {
        showNewsError(error.message);
    }
}

// ===== 首頁排行榜：團隊總積分 + 個人獎項（Group A/B/C、特殊獎）=====
// 團隊讀 schedule!O:V（P 隊名、V 總積分）。
// 個人讀 personal!A:M：C 01勝場、E CR勝場、G 總勝場、I 出賽局數、J HAT、K 白馬、L 床、M 三黑。
// 分組依 data/roster.json 的 class（報名等級取整數：A ≥14、B 8~13、C ≤7）。
const AWARD_GROUPS = [
    { key: 'A', label: 'Group A', awards: [
        { name: 'CR 勝場王', col: 4, unit: '勝' },
        { name: '白馬王', col: 10, unit: '次' }] },
    { key: 'B', label: 'Group B', awards: [
        { name: 'MVP', col: 8, unit: '局' },
        { name: '帽子王', col: 9, unit: '次' },
        { name: '床王', col: 11, unit: '次' }] },
    { key: 'C', label: 'Group C', awards: [
        { name: 'MVP', col: 8, unit: '局' },
        { name: '01 勝場王', col: 2, unit: '勝' },
        { name: '總勝場王', col: 6, unit: '勝' }] },
    { key: 'S', label: '特殊獎', awards: [
        { name: '三黑獎', col: 12, unit: '次' },
        { name: 'TOP LADY 獎', lady: true, minPlayed: 40 },
        { name: '酒水冠軍', store: true }] }
];
const AWARD_TOP_N = 5;

async function loadNewsRankings() {
    const teamTable = document.querySelector('.rankings table.ranking-table');
    if (!teamTable) return;
    const cfg = CONFIG[`SEASON${CURRENT_SEASON}`];
    const get = r => fetch(`https://sheets.googleapis.com/v4/spreadsheets/${cfg.SHEET_ID}/values/${r}?key=${cfg.API_KEY}`)
        .then(res => res.json()).then(d => (d.values || []).slice(1));
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fill = (table, rows, cols) => {
        table.querySelectorAll('tr:not(:first-child)').forEach(tr => tr.remove());
        if (!rows.length) {
            table.insertAdjacentHTML('beforeend', `<tr><td colspan="${cols}">尚無紀錄</td></tr>`);
            return;
        }
        rows.forEach(r => table.insertAdjacentHTML('beforeend', '<tr>' + r.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>'));
    };
    // 同分同名次
    const ranked = (list, key) => {
        let prev = null, rank = 0;
        return list.map((x, i) => { if (x[key] !== prev) { rank = i + 1; prev = x[key]; } return { ...x, rank }; });
    };
    try {
        const [teams, people, roster] = await Promise.all([
            get('schedule!O:V'), get('personal!A:M'),
            fetch('/data/roster.json').then(r => r.json()).catch(() => ({ teams: {} }))
        ]);
        const t = ranked(teams.filter(r => r[1]).map(r => ({ team: r[1], total: Number(r[7]) || 0 }))
            .sort((a, b) => b.total - a.total), 'total');
        fill(teamTable, t.map(x => [x.rank, x.team, x.total]), 3);
        [...teamTable.rows].slice(1).forEach(tr => tr.cells[1] && teamLinkify(tr.cells[1]));

        // 隊伍|暱稱 → A/B/C
        const classOf = {};
        Object.entries(roster.teams || {}).forEach(([team, v]) =>
            (v.players || []).forEach(p => { classOf[team + '|' + p.nick] = p.class; if (p.gender === 'F') classOf[team + '|' + p.nick + '|F'] = true; }));

        renderAwardBoard(people.filter(r => r[1]), classOf, ranked, esc);
        if (typeof linkifyRankingTables === 'function') linkifyRankingTables();
    } catch (e) {
        console.error('首頁排行榜載入失敗', e);
    }
}

function renderAwardBoard(people, classOf, ranked, esc) {
    const tabs = document.getElementById('awardTabs');
    const panels = document.getElementById('awardPanels');
    if (!tabs || !panels) return;

    const tableHtml = (award, pool) => {
        if (award.pending) return `<p class="award-note">${esc(award.pending)}</p>`;
        if (award.store) {
            // 店家獎：只列排名、隊名，資料季末統計後再補
            return '<table class="ranking-table"><tr><th>排名</th><th>隊名</th></tr><tr><td colspan="2">季末統計公布</td></tr></table>';
        }
        if (award.lady) {
            // 勝率 ＝ 總勝場 ÷ 出賽局數，女生選手且出賽達門檻
            const list = ranked(pool.filter(r => classOf[r[0] + '|' + r[1] + '|F'] && Number(r[8]) >= award.minPlayed)
                .map(r => ({ team: r[0], name: r[1], n: Math.round(Number(r[6]) / Number(r[8]) * 1000) / 10 }))
                .sort((a, b) => b.n - a.n), 'n').filter(x => x.rank <= AWARD_TOP_N);
            const rows = list.length
                ? list.map(x => `<tr><td>${x.rank}</td><td>${esc(x.team)}</td><td>${playerLinkHtml(x.name, x.team, esc(x.name))}</td><td>${x.n}%</td></tr>`).join('')
                : '<tr><td colspan="4">尚無紀錄</td></tr>';
            return `<table class="ranking-table"><tr><th>排名</th><th>隊名</th><th>姓名</th><th>勝率</th></tr>${rows}</table>`;
        }
        const list = ranked(pool.filter(r => Number(r[award.col]) > 0)
            .map(r => ({ team: r[0], name: r[1], n: Number(r[award.col]) }))
            .sort((a, b) => b.n - a.n), 'n').filter(x => x.rank <= AWARD_TOP_N);
        const rows = list.length
            ? list.map(x => `<tr><td>${x.rank}</td><td>${esc(x.team)}</td><td>${playerLinkHtml(x.name, x.team, esc(x.name))}</td><td>${x.n}</td></tr>`).join('')
            : '<tr><td colspan="4">尚無紀錄</td></tr>';
        return `<table class="ranking-table"><tr><th>排名</th><th>隊名</th><th>姓名</th><th>${award.unit === '局' ? '局數' : award.unit === '勝' ? '勝場' : '次數'}</th></tr>${rows}</table>`;
    };

    panels.innerHTML = AWARD_GROUPS.map((g, i) => {
        const pool = g.key === 'S' ? people : people.filter(r => classOf[r[0] + '|' + r[1]] === g.key);
        // 第二層：一次只顯示一個獎
        const subtabs = g.awards.map((a, j) =>
            `<button type="button" class="award-subtab${j ? '' : ' active'}" data-idx="${j}">${esc(a.name)}</button>`).join('');
        const blocks = g.awards.map((a, j) => `<div class="award-block" data-idx="${j}"${j ? ' hidden' : ''}>${a.note ? `<div class="award-title"><small>${esc(a.note)}</small></div>` : ''}${tableHtml(a, pool)}</div>`).join('');
        return `<div class="award-panel" data-group="${g.key}"${i ? ' hidden' : ''}><div class="award-subtabs">${subtabs}</div>${blocks}</div>`;
    }).join('') + '<p class="award-note">分組依報名等級：A 組 14 以上、B 組 8～13、C 組 7 以下。季末須出賽 40 局以上才列入得獎。</p>';

    tabs.innerHTML = AWARD_GROUPS.map((g, i) =>
        `<button type="button" class="league-tab${i ? '' : ' active'}" data-group="${g.key}">${g.label}</button>`).join('');
    tabs.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => {
        tabs.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
        panels.querySelectorAll('.award-panel').forEach(p => { p.hidden = p.dataset.group !== btn.dataset.group; });
    }));
    panels.querySelectorAll('.award-panel').forEach(panel => {
        const subs = panel.querySelectorAll('.award-subtab');
        subs.forEach(btn => btn.addEventListener('click', () => {
            subs.forEach(b => b.classList.toggle('active', b === btn));
            panel.querySelectorAll('.award-block').forEach(b => { b.hidden = b.dataset.idx !== btn.dataset.idx; });
        }));
    });
}

// 載入rule頁面數據
async function loadRuleData() {
    console.log('Rule頁面: 開始載入數據');
    // 這裡可以添加其他rule頁面需要的數據載入邏輯
}

// 更新新聞內容
function updateNewsContent(lastMatch, nextMatch) {
    const lastWeekContent = document.getElementById('lastWeekMatchesContent');
    const upcomingContent = document.getElementById('upcomingMatchesContent');

    if (lastWeekContent) {
        if (lastMatch) {
            lastWeekContent.innerHTML = createMatchesHTML(lastMatch, true);
        } else {
            lastWeekContent.innerHTML = '<p>沒有上週的比賽記錄</p>';
        }
    }

    if (upcomingContent) {
        if (nextMatch) {
            upcomingContent.innerHTML = createMatchesHTML(nextMatch);
        } else {
            upcomingContent.innerHTML = '<p>目前沒有安排的比賽</p>';
        }
    }
}

// 【修改 main.js (大檔案) 裡的這個函式】
async function loadRankData(page) {
    try {
        // 這裡的 'page' 變數來自 loadContent (例如 'rankS5', 'rankS6')
        const seasonNum = resolveSeasonNumber({ page }) || 3;
        const season = getSeason(seasonNum);
        const currentSeason = `SEASON${seasonNum}`;
        const config = CONFIG[currentSeason];
        if (!config) throw new Error('找不到配置');

        // 排行榜欄位範圍依賽季而定（新制 O:V、舊制 K:Q）
        const isNewRankLayout = season.rankRange === 'O:V';
        const rankRange = `schedule!${season.rankRange}`;
        const rankUrl = `https://sheets.googleapis.com/v4/spreadsheets/${config.SHEET_ID}/values/${rankRange}?key=${config.API_KEY}`;

        console.log('當前賽季:', season.label, '排名欄位:', season.rankRange);
        // console.log('正在請求團隊排名 URL:', rankUrl); // 已註釋：隱藏敏感資訊
        // ==========================================

        // 載入團隊排名 (【修改這裡】使用我們剛建立的 rankUrl 變數)
        const rankResponse = await fetch(rankUrl);
        if (!rankResponse.ok) throw new Error(`HTTP 錯誤! 狀態: ${rankResponse.status}`);

        const rankData = await rankResponse.json();
        if (!rankData.values || rankData.values.length === 0) {
            throw new Error('No data found in sheet');
        }

        // 【修改這裡】把 isS5OrS6 傳遞下去，讓 updateTeamRankings 知道如何解析
        updateTeamRankings(rankData.values.slice(1), isNewRankLayout);
        // 有分組的賽季（season.groups 有設定時）要把隊伍拆成分組分頁顯示，
        // 這段邏輯原本只寫在 pages/rankS1.html 自己的內嵌 <script> 裡，
        // 但那段 script 是透過 innerHTML 注入到 SPA 的，瀏覽器不會執行，
        // 所以首頁 #rankS1 這個多數人在用的入口一直是看到 12 隊平舖一列、沒有分頁籤。
        applyTeamGroupTabs(season);

        // 載入個人排名
        const personalResponse = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${config.SHEET_ID}/values/personal!A:M?key=${config.API_KEY}`);
        if (!personalResponse.ok) throw new Error(`HTTP 錯誤! 狀態: ${personalResponse.status}`);

        const personalData = await personalResponse.json();
        if (!personalData.values || personalData.values.length === 0) {
            throw new Error('No personal data found in sheet');
        }

        // 更新個人排名表格並設置功能 (這部分邏輯不變)
        const personalRankings = personalData.values.slice(1).map(row => ({
            team: row[0] || '',
            name: row[1] || '',
            wins01: parseFloat(row[2]) || 0,
            rate01: parseFloat(row[3]) || 0,
            winsCR: parseFloat(row[4]) || 0,
            rateCR: parseFloat(row[5]) || 0,
            totalWins: parseFloat(row[6]) || 0,
            totalRate: parseFloat(row[7]) || 0,
            played: parseFloat(row[8]) || 0,
            tb: parseFloat(row[12]) || 0,
            hat: parseFloat(row[9]) || 0,
            wh: parseFloat(row[10]) || 0,
            bed: parseFloat(row[11]) || 0
        }));

        // 依 roster.json 標上 A/B/C 組別
        try {
            const roster = await fetch('/data/roster.json').then(r => r.json());
            const classOf = {};
            Object.entries(roster.teams || {}).forEach(([team, v]) =>
                (v.players || []).forEach(p => { classOf[team + '|' + p.nick] = p.class; }));
            personalRankings.forEach(r => { r.group = classOf[r.team + '|' + r.name] || ''; });
        } catch (e) { personalRankings.forEach(r => { r.group = ''; }); }

        // 初始化個人排名相關功能
        initializePersonalRankings(personalRankings);

    } catch (error) {
        console.error('載入排名數據時發生錯誤:', error);
        showRankError(error.message);
    }
}

// 初始化個人排名功能
function initializePersonalRankings(rankings) {
    let currentData = [...rankings];
    let currentPage = 1;
    const rowsPerPage = 10;
    let currentSort = {
        column: 'totalWins',
        ascending: false
    };


    const rowHtml = (row, i) => {
        const start = 0, index = i;
        return `
            <tr>
                <td>${start + index + 1}</td>
                <td>${row.team}</td>
                <td>${row.group || ''}</td>
                <td>${playerLinkHtml(row.name, row.team)}</td>
                <td>${row.wins01}</td>
                <td>${row.winsCR}</td>
                <td>${row.totalWins}</td>
                <td>${row.tb}</td>
                <td>${row.hat}</td>
                <td>${row.wh}</td>
                <td>${row.bed}</td>
            </tr>
        `;
    };

    // 欄寬寫死：先把全部選手塞進表格量一次每欄最大寬度，之後每頁都套同一組寬度
    function lockColumnWidths() {
        const table = document.getElementById('personalTable');
        const tableBody = document.getElementById('personalTableBody');
        if (!table || !tableBody) return;
        tableBody.innerHTML = rankings.map((r, i) => rowHtml(r, i)).join('');
        const ths = [...table.querySelectorAll('thead th')];
        // 前三欄（排名／隊伍／組別）寬度由 CSS 固定，凍結位置靠它對齊，不量
        const fixed = [38, 78, 40];
        const widths = ths.map((th, k) => k < 3 ? fixed[k] : Math.ceil(th.getBoundingClientRect().width));
        ths.forEach((th, k) => { if (k < 3) return; const w = widths[k] + 'px'; th.style.width = w; th.style.minWidth = w; th.style.maxWidth = w; });
        table.style.tableLayout = 'fixed';
        table.style.width = widths.reduce((x, y) => x + y, 0) + 'px';
    }

    // 更新個人排名表格
    function updatePersonalTable() {
        const start = (currentPage - 1) * rowsPerPage;
        const end = start + rowsPerPage;
        const pageData = currentData.slice(start, end);
        const totalPages = Math.ceil(currentData.length / rowsPerPage);

        // 更新表格內容
        const tableBody = document.getElementById('personalTableBody');
        if (!tableBody) return;

        tableBody.innerHTML = pageData.map((row, index) => rowHtml(row, start + index)).join('');

        // 更新分頁信息
        const pageInfo = document.getElementById('pageInfo');
        if (pageInfo) {
            pageInfo.innerHTML = `第 ${currentPage} 頁，共 ${totalPages} 頁`;
        }

        // 更新分頁按鈕狀態
        const prevButton = document.getElementById('prevPage');
        const nextButton = document.getElementById('nextPage');
        if (prevButton) prevButton.disabled = currentPage === 1;
        if (nextButton) nextButton.disabled = currentPage === totalPages;
    }

    // 設置排序功能
    function setupSorting() {
        const headers = document.querySelectorAll('.sortable');
        headers.forEach(header => {
            header.addEventListener('click', () => {
                const column = header.dataset.column;
                if (currentSort.column === column) {
                    currentSort.ascending = !currentSort.ascending;
                } else {
                    currentSort.column = column;
                    currentSort.ascending = true;
                }

                // 移除所有排序指示器
                headers.forEach(h => h.classList.remove('asc', 'desc'));
                header.classList.add(currentSort.ascending ? 'asc' : 'desc');

                // 排序數據
                currentData.sort((a, b) => {
                    let aValue = a[column];
                    let bValue = b[column];

                    if (typeof aValue === 'string' && aValue.includes('%')) {
                        aValue = parseFloat(aValue);
                        bValue = parseFloat(bValue);
                    }

                    if (currentSort.ascending) {
                        return aValue > bValue ? 1 : -1;
                    } else {
                        return aValue < bValue ? 1 : -1;
                    }
                });

                currentPage = 1;
                updatePersonalTable();
            });
        });
    }

    // 設置篩選功能
    function setupFilters() {
        const teamFilter = document.getElementById('teamFilter');
        const nameSearch = document.getElementById('nameSearch');
        const resetButton = document.getElementById('resetFilter');

        if (!teamFilter || !nameSearch || !resetButton) return;

        // 獲取唯一的隊伍列表
        const uniqueTeams = [...new Set(rankings.map(row => row.team))]
            .filter(team => team)
            .sort();

        // 添加隊伍選項
        teamFilter.innerHTML = '<option value="">所有隊伍</option>' +
            uniqueTeams.map(team => `<option value="${team}">${team}</option>`).join('');

        let groupValue = '';
        const groupBar = document.getElementById('groupFilter');
        if (groupBar) {
            groupBar.innerHTML = [['', '全部'], ['A', 'Group A'], ['B', 'Group B'], ['C', 'Group C']]
                .map(([v, t]) => `<button type="button" data-group="${v}"${v ? '' : ' class="active"'}>${t}</button>`).join('');
            groupBar.addEventListener('click', e => {
                const b = e.target.closest('button[data-group]');
                if (!b) return;
                groupValue = b.dataset.group;
                groupBar.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
                filterData();
            });
        }

        function filterData() {
            const teamValue = teamFilter.value;
            const nameValue = nameSearch.value.toLowerCase();

            currentData = rankings.filter(row => {
                const teamMatch = !teamValue || row.team === teamValue;
                const nameMatch = !nameValue || row.name.toLowerCase().includes(nameValue);
                const groupMatch = !groupValue || row.group === groupValue;
                return teamMatch && nameMatch && groupMatch;
            });

            currentPage = 1;
            updatePersonalTable();
        }

        // 添加事件監聽器
        teamFilter.addEventListener('change', filterData);
        nameSearch.addEventListener('input', filterData);
        resetButton.addEventListener('click', () => {
            teamFilter.value = '';
            nameSearch.value = '';
            groupValue = '';
            if (groupBar) groupBar.querySelectorAll('button').forEach(x => x.classList.toggle('active', !x.dataset.group));
            currentData = [...rankings];
            currentPage = 1;
            updatePersonalTable();
        });
    }

    // 設置分頁功能
    function setupPagination() {
        const prevButton = document.getElementById('prevPage');
        const nextButton = document.getElementById('nextPage');

        if (prevButton) {
            prevButton.addEventListener('click', () => {
                if (currentPage > 1) {
                    currentPage--;
                    updatePersonalTable();
                }
            });
        }

        if (nextButton) {
            nextButton.addEventListener('click', () => {
                const totalPages = Math.ceil(currentData.length / rowsPerPage);
                if (currentPage < totalPages) {
                    currentPage++;
                    updatePersonalTable();
                }
            });
        }
    }

    lockColumnWidths();
    // 初始化所有功能
    setupSorting();
    setupFilters();
    setupPagination();
    updatePersonalTable();
}

// 【修改 main.js (大檔案) 裡的這個函式】

function updateTeamRankings(data, isS5OrS6 = false) {
    const tableBody = document.getElementById('rankTableBody');
    if (!tableBody) return;

    const rankings = data.map(row => {
        // S5/S6 判斷
        if (isS5OrS6) {
            // O:V (O排名, P隊名, Q勝, R敗, S和, T勝局數, U勝隊加分, V總積分)
            const team = row[1] || ''; // P 隊名
            const total = parseFloat(row[7] || 0); // V 總分
            return {
                team,
                wins: row[2] || '',   // Q 勝
                losses: row[3] || '', // R 敗
                draws: row[4] || '',  // S 和
                points: row[5] || '', // T 積分
                bonus: row[6] || '',  // U 勝隊加分
                total: isNaN(total) ? 0 : total
            };
        }

        // 舊版 K:Q 版面（條通不使用，保留相容）
        return {
            team: row[0] || '',
            wins: row[1] || '',
            losses: row[2] || '',
            draws: row[3] || '',
            points: row[4] || '',
            bonus: row[5] || '',
            total: parseFloat(row[6] || 0)
        };
    })
        // 過濾空行，並濾掉 O:V 範圍裡分組之間的表頭列
        // （那個表頭列 team="隊伍名稱"、total 因 parseFloat 失敗被當成 0，
        // 會通過 !isNaN(total) 檢查混進榜單——用「勝場欄位必須是數字」濾掉它）
        .filter(item => item.team && !isNaN(item.total) && /^\d+$/.test(String(item.wins).trim()))
        // 排序
        .sort((a, b) => b.total - a.total);

    // === 【這就是你要修正的地方】 ===
    // 確保所有 <td> 都在 同一個 <tr> 裡面
    tableBody.innerHTML = rankings.map((row, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${teamLinkHtml(row.team)}</td>
            <td>${row.wins}</td>
            <td>${row.losses}</td>
            <td>${row.draws}</td>
            <td>${row.points}</td>
            <td>${row.bonus}</td>
            <td>${row.total}</td>
        </tr>
    `).join('');
    // =================================
}

// 隊伍排名分組頁籤（適用於 S7 及未來分組賽季）
// 移植自 pages/rankS1.html 自己的內嵌 <script>：把 updateTeamRankings 畫出來的
// 隊伍平舖列表，依 season.groups 拆成分組分頁顯示、組內重新編號。
// 沒有分組設定的舊賽季呼叫這個函式會直接跳過，維持原本的平舖排名。
function applyTeamGroupTabs(season) {
    const groups = (season && season.groups) || {};
    const order = Object.keys(groups);
    if (!order.length) return;

    const body = document.getElementById('rankTableBody');
    const host = document.getElementById('rankLeagueTabs');
    if (!body) return;

    let current = order[0];

    function render() {
        const teams = groups[current] || [];
        let seq = 0;
        body.querySelectorAll('tr').forEach(tr => {
            const cells = tr.querySelectorAll('td');
            if (cells.length < 2) return;
            const name = cells[1].textContent.trim();
            const show = teams.includes(name);
            tr.hidden = !show;
            if (show) cells[0].textContent = ++seq; // 組內重新編號
        });
    }

    if (host) {
        host.innerHTML = order.map(k =>
            `<button class="league-tab${k === current ? ' active' : ''}" data-league="${k}">${k}</button>`).join('');
        host.onclick = function (e) {
            const tab = e.target.closest('.league-tab');
            if (!tab) return;
            current = tab.dataset.league;
            host.querySelectorAll('.league-tab').forEach(t => t.classList.toggle('active', t === tab));
            render();
        };
    }

    render();
}

// 分組賽程自動分配與頁籤建置 (適用於 S7 及未來分組賽季)
function distributeScheduleGroups(seasonNum) {
    try {
        const season = getSeason(seasonNum);
        if (!season) return;
        // scheduleTabs：不分組、改用上下半季頁籤的賽季（條通），依場次順序切，每 halfGames 場一個頁籤
        const groups = season.scheduleTabs || season.groups;
        if (!groups || !Object.keys(groups).length) return;
        const ORDER = Object.keys(groups);

        function groupOf(team) {
            if (!team) return null;
            for (const [g, ts] of Object.entries(groups)) {
                if (ts.includes(team)) return g;
            }
            return null;
        }

        function homeTeamOf(tr) {
            const c = tr.querySelectorAll('td.team-cell');
            return c.length ? c[0].textContent.trim() : null;
        }

        const host = document.getElementById('groupSections');
        const tabs = document.getElementById('groupTabs');
        const sourceTbody = document.querySelector('#sourceTable tbody') || document.querySelector('.schedule-table tbody');

        if (!host || !tabs || !sourceTbody) return;

        console.log('📡 [distributeScheduleGroups] 開始初始化分組區塊與頁籤...');

        // 建立分組區塊與頁籤 (若尚未建立)
        if (!host.querySelector('.group-block')) {
            host.innerHTML = ORDER.map((k, idx) => `
                <section class="group-block" data-group="${k}"${idx ? ' hidden' : ''}>
                    <div class="search-section">
                        <div class="search-title">篩選隊伍</div>
                        <div class="team-filters">
                            ${Array.from({ length: Math.ceil(groups[k].length / 3) }, (_, r) => `<div class="filter-row">${groups[k].slice(r * 3, r * 3 + 3).map(t => `<button class="team-btn" data-team="${t}">${t}</button>`).join('')}</div>`).join('')}
                        </div>
                    </div>
                    <div class="content-wrapper">
                        <table class="schedule-table group-table">
                            <thead><tr><th>日期</th><th>主隊</th><th>比分</th><th>客隊</th></tr></thead>
                            <tbody></tbody>
                        </table>
                        <div class="group-empty" hidden>沒有符合的比賽</div>
                    </div>
                </section>`).join('');

            tabs.innerHTML = ORDER.map((k, idx) =>
                `<button class="group-tab${idx ? '' : ' active'}" data-group="${k}">${k}</button>`).join('');

            tabs.querySelectorAll('.group-tab').forEach(tab => {
                tab.addEventListener('click', () => {
                    tabs.querySelectorAll('.group-tab').forEach(t => t.classList.toggle('active', t === tab));
                    host.querySelectorAll('.group-block').forEach(b => {
                        b.hidden = b.dataset.group !== tab.dataset.group;
                    });
                });
            });

            const state = new WeakMap();
            host.addEventListener('click', e => {
                const btn = e.target.closest('.team-btn');
                if (!btn || !host.contains(btn)) return;
                const block = btn.closest('.group-block');
                if (!block) return;
                let picked = state.get(block);
                if (!picked) { picked = new Set(); state.set(block, picked); }
                const team = btn.dataset.team;
                picked.has(team) ? picked.delete(team) : picked.add(team);
                block.querySelectorAll('.team-btn').forEach(b =>
                    b.classList.toggle('selected', picked.has(b.dataset.team)));

                const pickedArr = Array.from(picked);
                let shown = 0;
                block.querySelectorAll('tbody tr').forEach(tr => {
                    const cells = Array.from(tr.querySelectorAll('td.team-cell')).map(c => c.textContent.trim());
                    const hit = !pickedArr.length || cells.some(c => pickedArr.includes(c));
                    tr.style.display = hit ? '' : 'none';
                    if (hit) shown++;
                });
                const empty = block.querySelector('.group-empty');
                if (empty) empty.hidden = shown > 0;
            });
        }

        // 分配 60 場比賽至各自組別表格
        // 先清空各組表格的現有內容再重新分配，讓這個函式不管被呼叫幾次都
        // 是同一個結果——不清空的話，第二次呼叫會把新的一批列再 append
        // 一次到舊的列後面，畫面上同一場比賽就會看到兩遍。
        host.querySelectorAll('.group-block tbody').forEach(tb => { tb.innerHTML = ''; });

        const rows = Array.from(sourceTbody.querySelectorAll('tr'));
        console.log(`📡 [distributeScheduleGroups] 來源共 ${rows.length} 列，開始分配至 ${ORDER.join(', ')}`);

        for (const [i, tr] of rows.entries()) {
            const grp = season.scheduleTabs
                ? ORDER[Math.min(Math.floor(i / season.halfGames), ORDER.length - 1)]
                : groupOf(homeTeamOf(tr));
            if (!grp) continue;
            const targetBody = host.querySelector(`.group-block[data-group="${grp}"] tbody`);
            if (targetBody) targetBody.appendChild(tr);
        }
        console.log(`✅ [distributeScheduleGroups] 第 ${seasonNum} 屆賽程分組分配完成！`);
    } catch (err) {
        console.error('❌ [distributeScheduleGroups] 失敗:', err);
    }
}

// 載入賽程數據
async function loadScheduleData(page) {
    console.log('=== 開始載入賽程數據 ===', page);
    console.log('當前頁面:', window.location.href);
    console.log('seasonOverride:', typeof seasonOverride !== 'undefined' ? seasonOverride : '未定義');
    debugLog('開始載入賽程數據:', page);
    debugLog('當前頁面:', window.location.href);
    // 依序嘗試：頁面內的 seasonOverride → window.seasonOverride → 頁面名稱 → 網址路徑
    const override = (typeof seasonOverride !== 'undefined' && seasonOverride)
        ? seasonOverride
        : window.seasonOverride;

    const seasonNum = resolveSeasonNumber({
        page,
        override,
        path: window.location.pathname
    });

    const config = seasonNum ? CONFIG[`SEASON${seasonNum}`] : null;

    if (!config) {
        debugLog('無法確定配置，頁面:', page, '路徑:', window.location.pathname);
        return;
    }
    debugLog('判斷賽季為:', getSeason(seasonNum).label);

    // 構建 Google Sheets API URL - 讀取 schedule 工作表的 A:H 欄
    const sheetUrl = `https://sheets.googleapis.com/v4/spreadsheets/${config.SHEET_ID}/values/schedule!A:H?key=${config.API_KEY}`;
    debugLog('嘗試載入 Google Sheets 數據:', sheetUrl);

    try {
        showLoadingBar();
        debugLog('開始發送請求到 Google Sheets API');
        const response = await fetch(sheetUrl);
        debugLog('收到響應:', response.status, response.statusText);

        if (!response.ok) {
            throw new Error(`HTTP 錯誤! 狀態: ${response.status}`);
        }

        const data = await response.json();
        debugLog('Google Sheets API 響應成功');

        if (!data.values || !Array.isArray(data.values)) {
            throw new Error('無效的 Google Sheets 數據格式');
        }

        // 解析 Google Sheets 數據
        const rows = data.values;
        debugLog('收到的數據行數:', rows.length);

        // 使用統一的解析函數，並傳入正確的季度參數
        const currentSeason = `SEASON${config.season}`;
        const seasonMeta = getSeason(config.season);
        console.log('=== 使用的配置 ===');
        console.log('currentSeason:', currentSeason);
        console.log('config.SHEET_ID:', config.SHEET_ID);
        console.log('原始資料前3行:', rows.slice(0, 3));
        const parseResults = parseScheduleData(rows.slice(1), currentSeason); // 跳過標題行
        console.log('解析結果前3個:', parseResults.slice(0, 3));

        // 轉換解析結果為適合表格顯示的格式
        const scheduleData = parseResults.map(match => {
            // 轉換日期格式 - 確保年份正確
            // 依賽季補上年份（跨年賽季會自動判斷是開打年還是下一年）
            const fullDate = withSeasonYear(seasonMeta, match.date);

            debugLog('原始 match 資料:', match);
            const result = {
                gameNumber: match.gameCode,
                date: fullDate,           // A欄：日期
                awayTeam: match.team1,    // B欄：客隊
                awayScore: match.score1 || '',  // C欄：客隊分數
                homeTeam: match.team2,    // F欄：主隊
                homeScore: match.score2 || ''   // E欄：主隊分數
            };
            debugLog('轉換後的 result:', result);
            return result;
        });

        debugLog('解析的比賽數據:', scheduleData.length, '場比賽');

        // 獲取當前日期
        const currentDate = new Date();

        // 生成表格內容
        let tableContent = '';

        scheduleData.forEach((match) => {
            const matchDate = new Date(match.date);
            const hasScores = match.awayScore && match.homeScore && match.awayScore !== '' && match.homeScore !== '';
            const isPastMatch = matchDate < currentDate;

            // 提取遊戲編號數字部分 (G01 -> 01)，確保是兩位數格式
            const gameNumber = match.gameNumber.substring(1).padStart(2, '0');
            const gameResultPath = `game_result/${seasonMeta.resultDir}/g${gameNumber}.html`;

            // 生成日期單元格的HTML，添加點擊事件
            // 格式化顯示日期 (去掉年份，只顯示 M/D)
            let displayDate = match.date;
            if (match.date && match.date.includes('/')) {
                const dateParts = match.date.split('/');
                if (dateParts.length >= 3) {
                    // 從 2026/06/02 轉換成 6/2
                    displayDate = `${parseInt(dateParts[1])}/${parseInt(dateParts[2])}`;
                } else if (dateParts.length === 2) {
                    // 如果已經是 M/D 格式，去掉前導零
                    displayDate = `${parseInt(dateParts[0])}/${parseInt(dateParts[1])}`;
                }
            }

            let dateHtml = '';
            if (isPastMatch && hasScores) {
                // 為過去的比賽添加可點擊的日期，顯示比賽結果
                dateHtml = `<span class="clickable-date" data-game-url="${gameResultPath}">${displayDate}</span>`;
            } else {
                dateHtml = displayDate;
            }

            // 準備比分單元格的內容 - C欄(客隊分數) - E欄(主隊分數)
            let scoreContent = hasScores
                ? `${match.homeScore} - ${match.awayScore}`
                : 'vs';

            // 調試用：強制檢查資料
            console.log('表格行資料:', {
                gameNumber,
                date: match.date,
                awayTeam: match.awayTeam,
                awayScore: match.awayScore,
                homeTeam: match.homeTeam,
                homeScore: match.homeScore,
                scoreContent
            });

            // 生成表格行
            tableContent += `
                <tr id="match-${gameNumber}" data-game="${match.gameNumber}" data-date="${match.date}" class="${isPastMatch && hasScores ? 'clickable-match' : ''}">
                    <td class="date-cell">${dateHtml}</td>
                    <td class="team-cell">${match.homeTeam}</td>
                    <td class="score-cell">${scoreContent}</td>
                    <td class="team-cell">${match.awayTeam}</td>
                </tr>
            `;
        });

        // 更新表格內容
        const tableBody = document.querySelector('.schedule-table tbody');
        if (tableBody) {
            tableBody.innerHTML = tableContent;
            debugLog('表格內容已更新');

            // 若為分組賽季 (如 S7)，在 main.js 中自動建置頁籤並分配賽程列
            distributeScheduleGroups(seasonNum);

            // 添加日期單元格的點擊事件
            document.querySelectorAll('.clickable-date').forEach(dateElement => {
                dateElement.addEventListener('click', function (e) {
                    e.stopPropagation(); // 防止事件冒泡到tr
                    const gameUrl = this.getAttribute('data-game-url');
                    debugLog('點擊日期，顯示比賽詳情:', gameUrl);
                    if (gameUrl) {
                        showMatchDetails(gameUrl);
                    }
                });
            });

            // 設置表格行點擊事件
            setupMatchTableRows();

            // 登入的隊長：自己隊的比賽出現排陣按鈕（js/lineup.js）
            if (typeof initLineupSchedule === 'function') initLineupSchedule(scheduleData).then(() => window.initLive && initLive());

            // 重要: 重新初始化篩選功能
            debugLog('關鍵: 表格加載完成，延遲調用篩選功能初始化');

            // 確保清除所有按鈕的選中狀態
            document.querySelectorAll('.team-btn').forEach(btn => {
                btn.classList.remove('selected');
            });

            // 一個簡單的延遲，確保DOM完全更新
            setTimeout(() => {
                // 檢查並調用filter.js中的初始化函數
                debugLog('嘗試初始化篩選功能');
                try {
                    // 首先檢查全局命名空間
                    if (typeof window.initializeFilters === 'function') {
                        debugLog('找到window.initializeFilters函數，調用初始化');
                        window.initializeFilters();
                    } else if (typeof initializeFilters === 'function') {
                        debugLog('找到局部initializeFilters函數，調用初始化');
                        initializeFilters();
                    } else if (typeof window.setupScheduleFilters === 'function') {
                        debugLog('找到window.setupScheduleFilters函數，調用初始化');
                        window.setupScheduleFilters();
                    } else if (typeof setupScheduleFilters === 'function') {
                        debugLog('找到局部setupScheduleFilters函數，調用初始化');
                        setupScheduleFilters();
                    } else {
                        // 如果都找不到，使用備用函數
                        debugLog('使用內部備用篩選函數_setupScheduleFilters');
                        _setupScheduleFilters();
                    }
                } catch (error) {
                    debugLog('初始化篩選功能時發生錯誤:', error);
                    // 嘗試使用備用函數
                    try {
                        _setupScheduleFilters();
                    } catch (backupError) {
                        debugLog('備用篩選功能也失敗:', backupError);
                    }
                }
            }, 800); // 增加延遲時間，確保DOM和所有腳本都已加載
        } else {
            debugLog('找不到表格元素 .schedule-table tbody');
        }

        hideLoadingBar();
        debugLog('賽程數據載入完成');

    } catch (error) {
        debugLog('載入賽程數據時發生錯誤:', error);
        const tableBody = document.querySelector('.schedule-table tbody');
        if (tableBody) {
            tableBody.innerHTML = '<tr><td colspan="4">載入數據時發生錯誤</td></tr>';
        }
        hideLoadingBar();
    }
}

// 顯示比賽詳情 — 使用 fetch + inject（不使用 iframe，解決手機滾動與關閉問題）
// 排行榜表格裡的姓名做成可點擊連結，點下去用跟比賽詳情一樣的 iframe
// 彈窗（showMatchDetails）開啟 player.html，顯示該選手的跨屆生涯成績。
function playerLinkHtml(name, team, label = name) {
    if (!name) return '';
    // encodeURIComponent 不處理單引號，會截斷 onclick 裡的字串
    const enc = v => encodeURIComponent(v || '').replace(/'/g, '%27');
    const url = `pages/player.html?name=${enc(name)}&team=${enc(team)}`;
    return `<span class="player-link" onclick="showMatchDetails('${url}')">${label}</span>`;
}

function showMatchDetails(gameUrl) {
    console.log('✅ showMatchDetails (fetch 版本):', gameUrl);

    // 移除既有 modal
    const existingModal = document.getElementById('matchDetailOverlay');
    if (existingModal) existingModal.remove();

    // 建立 overlay（同 match-preview-overlay 結構）
    const overlay = document.createElement('div');
    overlay.id = 'matchDetailOverlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.7);z-index:10002;display:flex;justify-content:center;align-items:center;padding:10px;opacity:0;visibility:hidden;transition:opacity 0.3s ease,visibility 0.3s ease;';

    // 建立 card（明確給 85vh 高度，讓子元素可正確算尺寸）
    const card = document.createElement('div');
    card.id = 'matchDetailCard';
    card.style.cssText = 'position:relative;width:90%;max-width:500px;height:85vh;background:#fff;border-radius:8px;box-shadow:0 0 20px rgba(0,0,0,0.3);overflow:visible;display:flex;flex-direction:column;';

    // 載入中畫面
    card.innerHTML = '<div style="padding:40px;text-align:center;color:#999;">載入中...</div>';

    overlay.appendChild(card);
    document.body.appendChild(overlay);

    // 鎖定背景
    document.body.style.overflow = 'hidden';

    // 淡入
    requestAnimationFrame(function () {
        overlay.style.opacity = '1';
        overlay.style.visibility = 'visible';
    });

    // 點擊背景關閉
    overlay.addEventListener('click', function (e) {
        if (e.target === overlay) _closeDetailOverlay(overlay);
    });

    // 攔截 overlay 上的 touchmove，防止 iOS 底層頁面跟著滑動
    overlay.addEventListener('touchmove', function (e) {
        e.stopPropagation();
        // 只有在 scrollWrap 內部才允許捲動，其餘位置完全阻擋
        if (!e.target.closest || !e.target.closest('#matchDetailScrollWrap')) {
            e.preventDefault();
        }
    }, { passive: false });

    // ESC 關閉
    function onEsc(e) {
        if (e.key === 'Escape') { _closeDetailOverlay(overlay); document.removeEventListener('keydown', onEsc); }
    }
    document.addEventListener('keydown', onEsc);

    // 建立關閉按鈕，浮動樣式 (絕對定位於 modalContent 右上角)
    var closeHtml = '<button id="matchDetailCloseBtn" style="position:absolute;top:-12px;right:-12px;width:30px;height:30px;font-size:20px;display:flex;justify-content:center;align-items:center;background:#f44336;color:#fff;border:none;border-radius:50%;cursor:pointer;box-shadow:0 2px 5px rgba(0,0,0,0.3);z-index:10005;">✕</button>';
    card.style.overflow = 'visible'; // 讓按鈕可以超出卡片邊界
    card.innerHTML = closeHtml;

    // 建立滾動容器，負責 iOS 原生滑動
    var scrollWrap = document.createElement('div');
    scrollWrap.id = 'matchDetailScrollWrap';
    scrollWrap.style.cssText = 'position:relative;width:100%;height:100%;overflow-y:scroll;-webkit-overflow-scrolling:touch;border-radius:8px;background-color:#f5f5f5;';

    // 使用 iframe 以確保 game_result.js 等獨立腳本能存取全域 document 正常運作
    var iframe = document.createElement('iframe');
    iframe.src = gameUrl;
    iframe.style.cssText = 'width:100%;border:none;display:block;min-height:100%;';
    iframe.scrolling = 'no'; // 禁用 iframe 內部滾動，由外層 scrollWrap 處理原生滾動

    // 等待 iframe 載入後，動態調整其高度，讓外層可以原生滾動
    iframe.onload = function() {
        try {
            var doc = iframe.contentWindow.document;
            // 框內換頁（例如賽果點名字到選手介紹）時，先縮回再量高度並捲回頂端，
            // 否則會沿用上一頁的高度和捲動位置，看到一片空白
            iframe.style.height = '';
            scrollWrap.scrollTop = 0;
            var updateHeight = function() {
                var h = Math.max(doc.body.scrollHeight, doc.documentElement.scrollHeight, doc.body.offsetHeight);
                iframe.style.height = h + 20 + 'px'; // 加一點緩衝避免裁切
            };
            updateHeight();
            // 監聽動態產生的表格高度變化
            if (iframe.contentWindow.ResizeObserver) {
                new iframe.contentWindow.ResizeObserver(updateHeight).observe(doc.body);
            } else {
                setInterval(updateHeight, 500);
            }
        } catch(e) {
            console.warn('Iframe 跨域或無法調整高度:', e);
            iframe.scrolling = 'yes'; // 失敗時退回基本滾動
        }
    };

    scrollWrap.appendChild(iframe);
    card.appendChild(scrollWrap);

    // 綁定關閉按鈕
    var closeBtn = document.getElementById('matchDetailCloseBtn');
    if (closeBtn) {
        closeBtn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            _closeDetailOverlay(overlay);
        });
    }
}

// 關閉比賽詳情彈窗
function _closeDetailOverlay(overlay) {
    overlay.style.opacity = '0';
    overlay.style.visibility = 'hidden';
    document.body.style.overflow = '';
    setTimeout(function () { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 300);
}

// 關閉模態框
function closeMatchModal(modal) {
    modal.classList.remove('visible');
    document.body.style.overflow = ''; // 恢復背景滾動

    // 暫時禁用 body 的點擊，徹底防止 mobile ghost click 觸發底下的按鈕
    const originalPointerEvents = document.body.style.pointerEvents;
    document.body.style.pointerEvents = 'none';

    // 等待動畫完成後再移除元素
    setTimeout(() => {
        if (document.body.contains(modal)) {
            document.body.removeChild(modal);
        }
        document.body.style.pointerEvents = originalPointerEvents;
    }, 400); // 延長至 400ms 確保蓋過 ghost click 延遲
}

// 以下是原main.js中的筛选函数，為避免與filter.js衝突，將它们重命名
// 注意：這些函數通常不會被使用，而是由filter.js中的函數替代
function _setupScheduleFilters() {
    const teamButtons = document.querySelectorAll('.team-btn');
    if (teamButtons.length === 0) {
        return;
    }

    const selectedTeams = new Set();

    teamButtons.forEach(button => {
        const team = button.getAttribute('data-team');

        const newButton = button.cloneNode(true);
        button.parentNode.replaceChild(newButton, button);

        newButton.addEventListener('click', function () {
            const team = this.getAttribute('data-team');
            if (this.classList.contains('selected')) {
                this.classList.remove('selected');
                selectedTeams.delete(team);
            } else {
                this.classList.add('selected');
                selectedTeams.add(team);
            }

            _filterScheduleTable(Array.from(selectedTeams));
        });
    });
}

function _filterScheduleTable(selectedTeams) {
    debugLog('使用main.js中的備用篩選表格功能(_filterScheduleTable)');
    const tbody = document.querySelector('.schedule-table tbody');
    if (!tbody) {
        debugLog('未找到表格主體');
        return;
    }

    const rows = tbody.querySelectorAll('tr');

    if (selectedTeams.length === 0) {
        rows.forEach(row => {
            row.style.display = '';
            row.querySelectorAll('td').forEach(cell => {
                cell.classList.remove('highlight-team');
            });
        });
        return;
    }

    rows.forEach(row => {
        const cells = row.querySelectorAll('td');
        if (cells.length < 4) {
            return;
        }

        const homeTeam = cells[1].textContent.trim();
        const awayTeam = cells[3].textContent.trim();

        const matchFound = selectedTeams.some(team =>
            awayTeam.includes(team) || homeTeam.includes(team)
        );

        row.style.display = matchFound ? '' : 'none';

        if (matchFound) {
            if (selectedTeams.some(team => homeTeam.includes(team))) {
                cells[1].classList.add('highlight-team');
            } else {
                cells[1].classList.remove('highlight-team');
            }

            if (selectedTeams.some(team => awayTeam.includes(team))) {
                cells[3].classList.add('highlight-team');
            } else {
                cells[3].classList.remove('highlight-team');
            }
        }
    });
}

// 如果filter.js未加载，提供备用初始化函数
function _initializeFilters() {
    debugLog('使用main.js中的備用初始化函數(_initializeFilters)');
    _setupScheduleFilters();
}

function showLoadingBar() {
    const loadingBar = document.getElementById('loadingBar');
    if (loadingBar) {
        loadingBar.style.display = 'block';
        const loadingProgress = loadingBar.querySelector('.loading-progress');
        if (loadingProgress) {
            let progress = 0;
            const progressInterval = setInterval(() => {
                progress += 5;
                loadingProgress.style.width = `${Math.min(progress, 90)}%`;
                if (progress >= 90) clearInterval(progressInterval);
            }, 100);
        }
    }
}

function hideLoadingBar() {
    const loadingBar = document.getElementById('loadingBar');
    if (loadingBar) {
        const loadingProgress = loadingBar.querySelector('.loading-progress');
        if (loadingProgress) {
            loadingProgress.style.width = '100%';
        }
        setTimeout(() => {
            loadingBar.style.display = 'none';
        }, 500);
    }
}

// 錯誤處理函數
function showNewsError(message) {
    const lastWeekContent = document.getElementById('lastWeekMatchesContent');
    const upcomingContent = document.getElementById('upcomingMatchesContent');

    if (lastWeekContent) {
        lastWeekContent.innerHTML = `<p>載入上週戰況時發生錯誤: ${message}</p>`;
    }
    if (upcomingContent) {
        upcomingContent.innerHTML = `<p>載入近期比賽時發生錯誤: ${message}</p>`;
    }
}

function showRankError(message) {
    const rankTableBody = document.getElementById('rankTableBody');
    const personalTableBody = document.getElementById('personalTableBody');

    if (rankTableBody) {
        rankTableBody.innerHTML = `<tr><td colspan="8">載入排名時發生錯誤: ${message}</td></tr>`;
    }
    if (personalTableBody) {
        personalTableBody.innerHTML = `<tr><td colspan="10">載入個人排名時發生錯誤: ${message}</td></tr>`;
    }
}

function showScheduleError(message) {
    const leagueTable = document.getElementById('leagueTable');
    if (leagueTable) {
        leagueTable.innerHTML = `<tr><td colspan="4">載入賽程時發生錯誤: ${message}</td></tr>`;
    }
}

// 預加載資源
async function preloadResources(page = 'news') {
    debugLog('開始預加載資源，當前頁面:', page);

    // 基礎 CSS 文件（立即加載）
    const baseCssFiles = [
        'styles/index.css'
    ];

    // 頁面特定的 CSS 文件（按需加載）
    const pageCssMap = {
        'news': ['styles/news.css'],
        'rank': ['styles/rank.css'],
        'rankS4': ['styles/rank.css'],
        'rankS5': ['styles/rank.css'],
        'rankS6': ['styles/rank.css'],
        'schedule': ['styles/schedule.css'],
        'scheduleS4': ['styles/schedule.css'],
        'scheduleS5': ['styles/schedule.css'],
        'scheduleS6': ['styles/schedule.css'],
        'shops': ['styles/shops.css']
    };

    // 共用圖片（立即加載）- 使用 WebP 格式
    const commonImages = [
        'images/logo.png'
    ];

    // 頁面特定的圖片（按需加載）
    const pageImageMap = {
        'shops': [
            'images/fb-icon.png',
            'images/ig-icon.png',
            'images/phone-icon.png'
        ]
    };

    try {
        // 立即加載基礎 CSS
        const baseCssPromises = baseCssFiles.map(file => loadCSS(file, true, false));
        await Promise.all(baseCssPromises);
        debugLog('基礎 CSS 加載完成');

        // 立即加載共用圖片
        const commonImagePromises = commonImages.map(file => loadImage(file));
        Promise.all(commonImagePromises).then(() => {
            debugLog('共用圖片加載完成');
        });

        // 加載當前頁面需要的 CSS - 使用normal模式
        if (pageCssMap[page]) {
            const pageCssPromises = pageCssMap[page].map(file => loadCSS(file, true, false));
            Promise.all(pageCssPromises).then(() => {
                debugLog(`${page} 頁面 CSS 加載完成`);
            });
        }

        // 加載當前頁面需要的圖片
        if (pageImageMap[page]) {
            const pageImagePromises = pageImageMap[page].map(file => loadImage(file));
            Promise.all(pageImagePromises).then(() => {
                debugLog(`${page} 頁面圖片加載完成`);
            });
        }

        // 根據用戶交互來預加載其他頁面的資源
        if (window.cssPreloadingDone !== true) {
            setupPreloadOnHover();
            window.cssPreloadingDone = true;
        }
    } catch (error) {
        debugLog('資源加載過程中發生錯誤:', error);
    }
}

// 基於用戶交互的預加載策略
function setupPreloadOnHover() {
    const navItems = document.querySelectorAll('.sidebar-btn');
    const preloadedPages = new Set();

    navItems.forEach(item => {
        const page = item.dataset.page;
        if (!page || page === 'news' || preloadedPages.has(page)) return;

        item.addEventListener('mouseenter', () => {
            // 當用戶將鼠標懸停在導航項上時預加載對應頁面的CSS
            if (preloadedPages.has(page)) return;

            debugLog(`鼠標懸停預加載: ${page}`);
            const pageCssMap = {
                'rank': ['styles/rank.css'],
                'rankS4': ['styles/rank.css'],
                'rankS5': ['styles/rank.css'],
                'rankS6': ['styles/rank.css'],
                'schedule': ['styles/schedule.css'],
                'scheduleS4': ['styles/schedule.css'],
                'scheduleS5': ['styles/schedule.css'],
                'scheduleS6': ['styles/schedule.css'],
                'shops': ['styles/shops.css']
            };

            if (pageCssMap[page]) {
                pageCssMap[page].forEach(file => {
                    loadCSS(file, false, false);
                });
                preloadedPages.add(page);
            }
        });
    });
}

// 加載 CSS 文件
function loadCSS(file, isImportant = false, isPreload = false) {
    return new Promise((resolve, reject) => {
        // 檢查是否已經加載過此CSS文件
        const existingLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"], link[rel="preload"][as="style"]'));
        const isAlreadyLoaded = existingLinks.some(link => link.href.includes(file));

        // 如果已經加載過，只有在非預加載模式時才應用該CSS
        if (isAlreadyLoaded) {
            // 檢查是否為預加載模式的CSS需要轉為常規應用模式
            if (!isPreload) {
                const preloadLink = existingLinks.find(link =>
                    link.href.includes(file) &&
                    link.rel === 'preload' &&
                    link.getAttribute('as') === 'style'
                );

                // 如果找到預加載的鏈接，將其轉換為stylesheet
                if (preloadLink) {
                    debugLog(`將預加載的CSS轉為應用: ${file}`);
                    // 創建新的stylesheet鏈接而不是修改原有的
                    // 這樣可以避免閃爍和樣式突變問題
                    const styleLink = document.createElement('link');
                    styleLink.rel = 'stylesheet';
                    styleLink.href = preloadLink.href;
                    if (isImportant) {
                        styleLink.setAttribute('importance', 'high');
                    }

                    styleLink.onload = () => {
                        debugLog(`CSS已應用：${file}`);
                        resolve();
                    };

                    styleLink.onerror = (err) => {
                        debugLog(`CSS應用失敗: ${file}`, err);
                        reject(err);
                    };

                    document.head.appendChild(styleLink);
                    return;
                }
            }

            // 如果已經載入且不需要轉換，直接完成
            resolve();
            return;
        }

        // 創建新的link元素
        const link = document.createElement('link');

        // 設置通用屬性
        link.href = file;

        // 根據是否為預加載模式設置不同的屬性
        if (isPreload) {
            link.rel = 'preload';
            link.as = 'style';
            link.setAttribute('data-preload', 'true');
        } else {
            link.rel = 'stylesheet';
            if (isImportant) {
                link.setAttribute('importance', 'high');
            }
        }

        // 添加事件監聽器
        link.onload = () => {
            debugLog(`${isPreload ? 'CSS預加載' : 'CSS載入'}成功: ${file}`);
            resolve();
        };

        link.onerror = (err) => {
            debugLog(`${isPreload ? 'CSS預加載' : 'CSS載入'}失敗: ${file}`, err);
            reject(err);
        };

        // 添加到頁面
        document.head.appendChild(link);
    });
}

// 加載圖片
function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            debugLog(`圖片加載成功: ${src}`);
            resolve(img);
        };
        img.onerror = (err) => {
            debugLog(`圖片加載失敗: ${src}`, err);
            reject(err);
        };
        img.src = src;
    });
}

// 驗證 JSON 格式
function validateScheduleData(jsonText) {
    try {
        const parsed = JSON.parse(jsonText);
        if (!parsed.schedule || !Array.isArray(parsed.schedule)) {
            throw new Error('缺少 schedule 陣列');
        }

        if (parsed.schedule.length === 0) {
            throw new Error('schedule 陣列為空');
        }

        parsed.schedule.forEach((day, index) => {
            if (!day.date) {
                throw new Error(`第 ${index + 1} 個比賽日缺少日期`);
            }

            if (!day.games || !Array.isArray(day.games)) {
                throw new Error(`第 ${index + 1} 個比賽日 (${day.date}) 缺少 games 陣列`);
            }

            day.games.forEach((game, gameIndex) => {
                if (!game.game_number) {
                    throw new Error(`${day.date} 的第 ${gameIndex + 1} 場比賽缺少遊戲編號`);
                }
                if (!game.team1) {
                    throw new Error(`${day.date} 的第 ${gameIndex + 1} 場比賽 (${game.game_number}) 缺少隊伍1`);
                }
                if (!game.team2) {
                    throw new Error(`${day.date} 的第 ${gameIndex + 1} 場比賽 (${game.game_number}) 缺少隊伍2`);
                }
            });
        });

        return true;
    } catch (e) {
        debugLog('JSON 驗證錯誤:', e.message);
        throw e;
    }
}

// 設置表格行點擊事件
function setupMatchTableRows() {
    const clickableMatches = document.querySelectorAll('.clickable-match');
    debugLog('找到可點擊比賽行數:', clickableMatches.length);

    clickableMatches.forEach(row => {
        row.addEventListener('click', function () {
            debugLog('點擊比賽行:', this.id);
            const dateCell = this.querySelector('.date-cell');
            if (dateCell) {
                const clickableDate = dateCell.querySelector('.clickable-date');
                if (clickableDate) {
                    const gameUrl = clickableDate.getAttribute('data-game-url');
                    debugLog('找到比賽URL:', gameUrl);
                    if (gameUrl) {
                        showMatchDetails(gameUrl);
                    }
                }
            }
        });
    });
}

// 頁面載入時執行
document.addEventListener('DOMContentLoaded', function () {
    debugLog('頁面載入完成');

    // 設置漢堡選單處理
    setupHamburgerMenu();

    // 設置導航
    setupNavigation();

    // 處理URL中的錨點
    const hash = window.location.hash.substring(1);
    if (hash) {
        debugLog('處理URL中的錨點:', hash);
        const parts = hash.split('/');
        const page = parts[0];
        const anchor = parts.length > 1 ? parts[1] : null;

        if (page) {
            loadContent(page, anchor, false);
        }
    } else {
        debugLog('沒有錨點，載入默認頁面');
        loadContent('news', null, true);
    }

    // 監聽瀏覽器前進後退
    window.addEventListener('popstate', function (event) {
        debugLog('瀏覽器導航:', event.state);
        if (event.state && event.state.page) {
            loadContent(event.state.page, event.state.anchor, false);
        } else {
            loadContent('news', null, false);
        }
    });
});

// 新聞展開/收起功能
function toggleAllNews() {
    console.log('toggleAllNews 被調用');
    const expandableNews = document.getElementById('expandableNews');
    const expandBtn = document.getElementById('expandBtn');

    if (!expandableNews || !expandBtn) {
        console.log('找不到展開元素');
        return;
    }

    if (expandableNews.classList.contains('show-all')) {
        // 收起
        expandableNews.classList.remove('show-all');
        expandBtn.textContent = '顯示全部';
        console.log('新聞已收起');
    } else {
        // 展開
        expandableNews.classList.add('show-all');
        expandBtn.textContent = '收起';
        console.log('新聞已展開');

        // 如果展開的新聞中有折疊項目，初始化它們
        setTimeout(() => {
            initializeNewsToggle();
        }, 100);
    }
}

// Awards頁面初始化函數
async function initializeAwardsPage() {
    console.log('🖼️ 開始初始化Awards頁面...');

    // 等待DOM載入完成
    await new Promise(resolve => setTimeout(resolve, 300));

    // 檢查DOM元素是否存在
    console.log('🔍 檢查Awards頁面DOM元素...');
    const seasons = ['s6', 's5', 's4', 's3', 's2'];
    const foundSeasons = seasons.filter(season => document.getElementById(`gallery-${season}`));

    console.log('Gallery elements found:', foundSeasons);

    if (foundSeasons.length === 0) {
        console.error('❌ Awards頁面DOM元素未找到');
        return;
    }

    // 載入各季度照片
    console.log('⏳ 開始載入各季度照片...');

    for (const season of foundSeasons) {
        try {
            await loadPhotosForSeason(season);
            console.log(`✅ ${season}載入完成`);
        } catch (error) {
            console.error(`❌ ${season}載入失敗:`, error);
        }
    }

    console.log('🏁 Awards頁面初始化完成！');
}

// 照片載入函數
async function loadPhotosForSeason(season) {
    console.log(`🔍 開始載入 ${season} 季度的照片...`);

    const galleryId = `gallery-${season}`;
    const loadingId = `loading-${season}`;
    const gallery = document.getElementById(galleryId);
    const loading = document.getElementById(loadingId);

    if (!gallery || !loading) {
        console.error(`❌ 找不到 ${season} 的DOM元素`);
        return;
    }

    try {
        // 嘗試載入該季度的照片
        const photoFiles = await getPhotoFiles(season);
        console.log(`${season} 找到照片:`, photoFiles);

        if (photoFiles.length > 0) {
            // 隱藏載入訊息
            loading.style.display = 'none';

            // 修改路徑，指向正確的season資料夾
            const seasonFolder = season.replace('s', 'season');

            // 顯示照片
            photoFiles.forEach(fileName => {
                console.log(`🖼️ 嘗試顯示照片: ${fileName}`);

                const photoItem = document.createElement('div');
                photoItem.className = 'photo-item';

                // 使用絕對路徑
                const imagePath = `/images/award/${seasonFolder}/${fileName}`;

                photoItem.onclick = () => {
                    console.log(`🔍 點擊照片，使用路徑: ${imagePath}`);
                    openLightbox(imagePath);
                };

                const img = document.createElement('img');
                img.src = imagePath;
                img.className = 'photo-thumbnail';
                img.alt = `${season} 賽事照片`;
                img.onload = () => {
                    console.log(`✅ 成功載入照片縮圖: ${fileName}`);
                };
                img.onerror = () => {
                    console.log(`❌ 載入照片失敗: ${fileName}`);
                    photoItem.innerHTML = `
                        <div class="photo-placeholder">
                            <div class="photo-icon">📷</div>
                            <div class="photo-title">載入失敗</div>
                        </div>
                    `;
                };

                photoItem.appendChild(img);
                gallery.appendChild(photoItem);
                console.log(`➕ 已添加照片元素到gallery: ${fileName}`);
            });
        } else {
            // 沒有照片時顯示佔位符
            console.log(`${season} 沒有找到照片，顯示佔位符`);
            showPlaceholders(season);
        }
    } catch (error) {
        console.log(`載入 ${season} 照片出錯:`, error);
        showPlaceholders(season);
    }
}

// 獲取照片檔案列表
async function getPhotoFiles(season) {
    console.log(`🔍 開始檢查 ${season} 季度的照片檔案...`);

    // 根據實際的季別資料夾和檔案名稱
    const knownFiles = {
        's6': ['season6_01.webp', 'season6_02.webp', 'season6_03.webp', 'season6_04.webp', 'season6_05.webp', 'season6_06.webp', 'season6_07.webp', 'season6_08.webp', 'season6_09.webp', 'season6_10.webp', 'season6_11.webp', 'season6_12.webp', 'season6_13.webp', 'season6_14.webp', 'season6_15.webp', 'season6_16.webp'],
        's5': ['season5_01.webp', 'season5_02.webp', 'season5_03.webp', 'season5_04.webp', 'season5_05.webp', 'season5_06.webp', 'season5_07.webp', 'season5_08.webp', 'season5_09.webp', 'season5_10.webp', 'season5_11.webp', 'season5_12.webp', 'season5_13.webp', 'season5_14.webp', 'season5_15.webp', 'season5_16.webp', 'season5_17.webp'],
        's4': ['IMG_9918.webp', 'IMG_9919.webp', 'IMG_9920.webp', 'IMG_9921.webp', 'IMG_9922.webp', 'IMG_9923.webp'],
        's3': ['IMG_9924.webp', 'IMG_9925.webp', 'IMG_9926.webp', 'IMG_9927.webp', 'IMG_9928.webp', 'IMG_9929.webp', 'IMG_9930.webp'],
        's2': ['IMG_9931.webp', 'IMG_9932.webp', 'IMG_9933.webp']
    };

    const seasonFiles = knownFiles[season] || [];
    console.log(`📋 ${season} 的已知檔案清單:`, seasonFiles);

    const existingFiles = [];

    // 修改路徑，指向正確的season資料夾
    const seasonFolder = season.replace('s', 'season');
    console.log(`📁 季度資料夾名稱: ${seasonFolder}`);

    for (const fileName of seasonFiles) {
        const imagePath = `/images/award/${seasonFolder}/${fileName}`;
        console.log(`🔗 檢查檔案路徑: ${imagePath}`);

        try {
            // 嘗試載入圖片
            const response = await fetch(imagePath);
            console.log(`📡 Fetch狀態: ${response.status} ${response.statusText} for ${fileName}`);

            if (response.ok) {
                console.log(`✅ 檔案存在: ${fileName} (${response.status})`);
                existingFiles.push(fileName);
            } else {
                console.log(`❌ 檔案不存在: ${fileName} (${response.status})`);
            }
        } catch (error) {
            console.log(`💥 檢查檔案失敗: ${fileName}`, error);
        }
    }

    console.log(`📊 ${season} 最終找到的檔案:`, existingFiles);
    return existingFiles;
}

// 顯示佔位符
function showPlaceholders(season) {
    const galleryId = `gallery-${season}`;
    const loadingId = `loading-${season}`;
    const gallery = document.getElementById(galleryId);
    const loading = document.getElementById(loadingId);

    if (!gallery || !loading) return;

    loading.textContent = `${season.toUpperCase()} 照片整理中，敬請期待！`;
    loading.className = 'loading-message';

    // 根據不同季度顯示不同的佔位符
    const placeholders = getPlaceholdersForSeason(season);

    placeholders.forEach(placeholder => {
        const photoItem = document.createElement('div');
        photoItem.className = 'photo-placeholder';
        photoItem.innerHTML = `
            <div class="photo-icon">${placeholder.icon}</div>
            <div class="photo-title">${placeholder.title}</div>
        `;
        gallery.appendChild(photoItem);
    });
}

// 獲取各季度的佔位符
function getPlaceholdersForSeason(season) {
    const placeholderData = {
        's4': [
            { icon: '🏆', title: '冠軍頒獎' },
            { icon: '🥇', title: 'MVP獎項' },
            { icon: '📸', title: '大合照' },
            { icon: '🎉', title: '慶祝派對' }
        ],
        's3': [
            { icon: '🏆', title: '頒獎典禮' },
            { icon: '🎯', title: '比賽瞬間' },
            { icon: '👥', title: '團隊精神' }
        ],
        's2': [
            { icon: '💰', title: '阿淦幣發行' },
            { icon: '😈', title: '倒霉鬼獎' },
            { icon: '🏆', title: '冠軍頒獎' },
            { icon: '🍻', title: '首次消費' }
        ]
    };

    return placeholderData[season] || [];
}

// 燈箱功能相關變數
let currentLightboxImages = [];
let currentImageIndex = 0;

// 燈箱功能
function openLightbox(imageSrc, allImages = null, imageIndex = 0) {
    console.log('🖼️ 打開燈箱:', imageSrc);
    const lightbox = document.getElementById('lightbox');
    const lightboxImg = document.getElementById('lightbox-img');

    if (lightbox && lightboxImg) {
        // 設定當前圖片列表和索引
        if (allImages && Array.isArray(allImages)) {
            currentLightboxImages = allImages;
            currentImageIndex = imageIndex;
        } else {
            // 如果沒有提供圖片列表，嘗試從當前頁面獲取
            currentLightboxImages = getCurrentPageImages();
            currentImageIndex = currentLightboxImages.findIndex(img => img.includes(imageSrc.split('/').pop()));
            if (currentImageIndex === -1) currentImageIndex = 0;
        }

        lightboxImg.src = imageSrc;
        lightbox.style.display = 'block';

        // 更新導航按鈕狀態
        updateNavigationButtons();

        console.log(`📸 燈箱已開啟，當前圖片 ${currentImageIndex + 1}/${currentLightboxImages.length}`);
    } else {
        console.log('燈箱元素未找到，改用新視窗開啟');
        window.open(imageSrc, '_blank');
    }
}

function closeLightbox() {
    const lightbox = document.getElementById('lightbox');
    if (lightbox) {
        lightbox.style.display = 'none';
        currentLightboxImages = [];
        currentImageIndex = 0;
    }
}

// 燈箱導航功能
function navigateLightbox(direction) {
    if (currentLightboxImages.length === 0) return;

    // 計算新的索引
    const newIndex = currentImageIndex + direction;

    // 循環播放
    if (newIndex >= currentLightboxImages.length) {
        currentImageIndex = 0;
    } else if (newIndex < 0) {
        currentImageIndex = currentLightboxImages.length - 1;
    } else {
        currentImageIndex = newIndex;
    }

    // 更新圖片
    const lightboxImg = document.getElementById('lightbox-img');
    if (lightboxImg) {
        lightboxImg.src = currentLightboxImages[currentImageIndex];
        console.log(`📸 切換到圖片 ${currentImageIndex + 1}/${currentLightboxImages.length}`);
    }

    // 更新導航按鈕狀態
    updateNavigationButtons();
}

// 更新導航按鈕狀態
function updateNavigationButtons() {
    const prevBtn = document.querySelector('.lightbox-prev');
    const nextBtn = document.querySelector('.lightbox-next');

    if (prevBtn && nextBtn) {
        // 如果只有一張圖片，隱藏導航按鈕
        if (currentLightboxImages.length <= 1) {
            prevBtn.style.display = 'none';
            nextBtn.style.display = 'none';
        } else {
            prevBtn.style.display = 'block';
            nextBtn.style.display = 'block';
        }
    }
}

// 獲取當前頁面的所有圖片
function getCurrentPageImages() {
    const images = [];

    // 根據實際的季別資料夾和檔案名稱
    const knownFiles = {
        's6': ['season6_01.webp', 'season6_02.webp', 'season6_03.webp', 'season6_04.webp', 'season6_05.webp', 'season6_06.webp', 'season6_07.webp', 'season6_08.webp', 'season6_09.webp', 'season6_10.webp', 'season6_11.webp', 'season6_12.webp', 'season6_13.webp', 'season6_14.webp', 'season6_15.webp', 'season6_16.webp'],
        's5': ['season5_01.webp', 'season5_02.webp', 'season5_03.webp', 'season5_04.webp', 'season5_05.webp', 'season5_06.webp', 'season5_07.webp', 'season5_08.webp', 'season5_09.webp', 'season5_10.webp', 'season5_11.webp', 'season5_12.webp', 'season5_13.webp', 'season5_14.webp', 'season5_15.webp', 'season5_16.webp', 'season5_17.webp'],
        's4': ['IMG_9918.webp', 'IMG_9919.webp', 'IMG_9920.webp', 'IMG_9921.webp', 'IMG_9922.webp', 'IMG_9923.webp'],
        's3': ['IMG_9924.webp', 'IMG_9925.webp', 'IMG_9926.webp', 'IMG_9927.webp', 'IMG_9928.webp', 'IMG_9929.webp', 'IMG_9930.webp'],
        's2': ['IMG_9931.webp', 'IMG_9932.webp', 'IMG_9933.webp']
    };

    // 收集所有季度的圖片
    ['s6', 's5', 's4', 's3', 's2'].forEach(season => {
        const seasonFolder = season.replace('s', 'season');
        const seasonFiles = knownFiles[season] || [];
        seasonFiles.forEach(fileName => {
            images.push(`/images/award/${seasonFolder}/${fileName}`);
        });
    });

    return images;
}

// 鍵盤導航支援
function handleLightboxKeyboard(event) {
    const lightbox = document.getElementById('lightbox');
    if (lightbox && lightbox.style.display === 'block') {
        switch (event.key) {
            case 'Escape':
                closeLightbox();
                break;
            case 'ArrowLeft':
                navigateLightbox(-1);
                break;
            case 'ArrowRight':
                navigateLightbox(1);
                break;
        }
    }
}

// 添加鍵盤事件監聽器
document.addEventListener('keydown', handleLightboxKeyboard);

// 添加到window物件，讓awards.html能夠調用
window.openLightbox = openLightbox;
window.closeLightbox = closeLightbox;
window.navigateLightbox = navigateLightbox;

// 照片輪播功能
let carouselImages = [];
let currentCarouselIndex = 0;
let carouselInterval = null;
let carouselImagePositions = {};
// 每張圖的輪播標題；沒列的用預設標題（頒獎照）
let carouselImageTitles = {};
const carouselDefaultTitle = 'TTDarts 條通盃';

// 取得照片的 object-position（預設 center 30%）
function getCarouselObjectPosition(src) {
    const fileName = (src || '').split('/').pop();
    return `center ${carouselImagePositions[fileName] || '30%'}`;
}

// 初始化照片輪播
function initializePhotoCarousel() {
    console.log('🎠 開始初始化照片輪播...');

    // Season 6 的照片列表 - 使用 WebP 格式以改善性能
    const season6Images = [
        '/images/award/season6/season6_01.webp',
        '/images/award/season6/season6_02.webp',
        '/images/award/season6/season6_03.webp',
        '/images/award/season6/season6_04.webp',
        '/images/award/season6/season6_05.webp',
        '/images/award/season6/season6_06.webp',
        '/images/award/season6/season6_07.webp',
        '/images/award/season6/season6_08.webp',
        '/images/award/season6/season6_09.webp',
        '/images/award/season6/season6_10.webp',
        '/images/award/season6/season6_11.webp',
        '/images/award/season6/season6_12.webp',
        '/images/award/season6/season6_13.webp',
        '/images/award/season6/season6_14.webp',
        '/images/award/season6/season6_15.webp',
        '/images/award/season6/season6_16.webp'
    ];

    // 隨機打亂照片順序 (Fisher-Yates shuffle)
    for (let i = season6Images.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [season6Images[i], season6Images[j]] = [season6Images[j], season6Images[i]];
    }

    // 每張照片的垂直焦點（object-position Y 值）
    // 輪播容器是寬扁的 (800x400)，直式照片會被裁掉上下，
    // 依每張照片臉部的位置微調，避免切到頭
    carouselImagePositions = {
        'season6_01.webp': '30%',
        'season6_02.webp': '30%',
        'season6_03.webp': '45%',
        'season6_04.webp': '40%',
        'season6_05.webp': '30%',
        'season6_06.webp': '40%',
        'season6_07.webp': '40%',
        'season6_08.webp': '40%',
        'season6_09.webp': '35%',
        'season6_10.webp': '30%',
        'season6_11.webp': '50%',
        'season6_12.webp': '25%',
        'season6_13.webp': '10%',
        'season6_14.webp': '10%',
        'season6_15.webp': '30%',
        'season6_16.webp': '30%',
        // 賽制圖內容上下置中，桌機裁掉上下各一點剛好落在留白
        's7_playoffs.webp': '50%'
    };

    carouselImageTitles = {
        'logo.png': 'TTDarts'
    };

    // 季後賽賽制圖固定第一張，不參與隨機排序
    carouselImages = ['/images/logo.png'];

    // 檢查DOM元素是否存在
    const carouselImage = document.getElementById('carousel-image');
    const carouselDots = document.getElementById('carousel-dots');

    if (!carouselImage || !carouselDots) {
        console.log('❌ 輪播元素未找到');
        return;
    }

    // 初始化圓點指示器
    createCarouselDots();

    // 載入第一張圖片；HTML 已經直接顯示第一張（LCP 優化）時就不要再淡出淡入一次，
    // 否則第一張看起來會播兩次
    if (carouselImages.length > 0) {
        if (carouselImage.getAttribute('src').endsWith(carouselImages[0].split('/').pop())) {
            currentCarouselIndex = 0;
            carouselImage.style.objectPosition = getCarouselObjectPosition(carouselImages[0]);
            updateCarouselTitle(carouselImages[0]);
            updateCarouselDots(0);
        } else {
            loadCarouselImage(0);
        }
        startCarouselAutoPlay();
        console.log(`✅ 照片輪播初始化完成，共 ${carouselImages.length} 張照片`);
    }
}



// 創建輪播圓點
function createCarouselDots() {
    const carouselDots = document.getElementById('carousel-dots');
    if (!carouselDots) return;

    carouselDots.innerHTML = '';

    carouselImages.forEach((_, index) => {
        const dot = document.createElement('div');
        dot.className = 'carousel-dot';
        if (index === 0) dot.classList.add('active');

        dot.addEventListener('click', () => {
            goToCarouselImage(index);
        });

        carouselDots.appendChild(dot);
    });
}

// 全局變數來控制動畫狀態
let isCarouselAnimating = false;

// 輪播狀態追蹤：哪個圖片元素當前是主要的
let currentMainImageId = 'carousel-image';

// 載入指定索引的圖片（簡化版 - 使用 opacity 淡入淡出）
function loadCarouselImage(index) {
    const carouselImage = document.getElementById('carousel-image');
    if (!carouselImage || !carouselImages[index]) return;

    // 同步更新當前索引
    currentCarouselIndex = index;

    // 如果正在動畫中，跳過
    if (isCarouselAnimating) return;

    isCarouselAnimating = true;

    // 淡出當前圖片
    carouselImage.style.opacity = '0';

    // 等待淡出完成後更換圖片
    setTimeout(() => {
        carouselImage.src = carouselImages[index];
        carouselImage.style.objectPosition = getCarouselObjectPosition(carouselImages[index]);
        updateCarouselTitle(carouselImages[index]);
        // 淡入新圖片
        carouselImage.style.opacity = '1';

        // 更新圓點
        updateCarouselDots(index);

        isCarouselAnimating = false;

        console.log(`✅ 切換到第 ${index + 1} 張圖片`);
    }, 500);
}

// 設置圖片點擊事件的輔助函數
function setupImageClickEvent(imageElement) {
    imageElement.onclick = () => {
        if (parent && parent.loadContent) {
            parent.loadContent('awards');
        } else {
            window.location.href = '../pages/awards.html';
        }
    };
    imageElement.style.cursor = 'pointer';
}

// 更新輪播標題（空字串就隱藏）
function updateCarouselTitle(src) {
    const titleEl = document.querySelector('.carousel-title');
    if (!titleEl) return;
    const fileName = (src || '').split('/').pop();
    const title = fileName in carouselImageTitles ? carouselImageTitles[fileName] : carouselDefaultTitle;
    titleEl.textContent = title;
    titleEl.style.display = title ? '' : 'none';
    updateCarouselLink(fileName);
}

// 輪播第一張是季後賽賽制圖，點下去開季後賽頁；其餘是活動照片，不給點。
// 掛在 updateCarouselTitle 裡，因為每次換圖都會經過它。
const CAROUSEL_LINKS = {};

function updateCarouselLink(fileName) {
    const box = document.querySelector('.carousel-container');
    if (!box) return;
    const fn = CAROUSEL_LINKS[fileName];
    box.style.cursor = fn ? 'pointer' : '';
    box.onclick = fn ? function (e) {
        // 圓點是用來切圖的，點圓點不要同時開視窗
        if (e.target.closest('.carousel-dot')) return;
        if (typeof window[fn] === 'function') window[fn]();
    } : null;
}

// 更新圓點指示器
function updateCarouselDots(activeIndex) {
    const dots = document.querySelectorAll('.carousel-dot');
    dots.forEach((dot, index) => {
        if (index === activeIndex) {
            dot.classList.add('active');
        } else {
            dot.classList.remove('active');
        }
    });
}

// 跳轉到指定圖片
function goToCarouselImage(index) {
    if (index >= 0 && index < carouselImages.length) {
        currentCarouselIndex = index;
        loadCarouselImage(index);

        // 重啟自動播放
        stopCarouselAutoPlay();
        startCarouselAutoPlay();
    }
}

// 下一張圖片
function nextCarouselImage() {
    const previousIndex = currentCarouselIndex;
    currentCarouselIndex = (currentCarouselIndex + 1) % carouselImages.length;

    loadCarouselImage(currentCarouselIndex);
}

// 開始自動播放
function startCarouselAutoPlay() {
    if (carouselImages.length <= 1) return;
    stopCarouselAutoPlay(); // 重複初始化時避免同時跑兩個計時器

    carouselInterval = setInterval(() => {
        nextCarouselImage();
    }, 7000); // 每7秒切換

    console.log('▶️ 照片輪播自動播放已開始');
}

// 停止自動播放
function stopCarouselAutoPlay() {
    if (carouselInterval) {
        clearInterval(carouselInterval);
        carouselInterval = null;
        console.log('⏸️ 照片輪播自動播放已停止');
    }
}

// 當頁面切換時停止輪播
function stopCarouselOnPageChange() {
    stopCarouselAutoPlay();
    carouselImages = [];
    currentCarouselIndex = 0;
    isCarouselAnimating = false; // 重置動畫狀態
    currentMainImageId = 'carousel-image'; // 重置主圖片引用
}
// 參賽隊伍頁：點選手開個人生涯頁（含鳳凰歷屆紀錄）
document.addEventListener('click', e => {
    const li = e.target.closest && e.target.closest('.player-list li[data-name]');
    if (!li) return;
    showMatchDetails(`pages/player.html?name=${encodeURIComponent(li.dataset.name)}&team=${encodeURIComponent(li.dataset.team || '')}`);
});

// 隊名 → 參賽隊伍頁的錨點；排名表的隊名點了會開該隊的卡片
const TEAM_ANCHORS = {
    'BAR ACE夜間飛行': 'bar-ace', 'Dally Bar': 'dally-bar', 'One9夭夭隊': 'one9-yaoyao',
    'One9奈奈隊': 'one9-nainai', '夜露思哭': 'yelu', '蜜蜂讚讚讚': 'mifeng',
    '普力獅': 'pulishi', '普拉斯狼': 'pluswolf', '老地方棒棒': 'laodifang'
};
function teamLinkHtml(team) {
    const t = String(team || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return TEAM_ANCHORS[team] ? `<span class="team-link" data-team="${t}">${t}</span>` : t;
}
function teamLinkify(td) {
    const team = td.textContent.trim();
    if (TEAM_ANCHORS[team]) td.innerHTML = teamLinkHtml(team);
}
document.addEventListener('click', e => {
    const el = e.target.closest && e.target.closest('.team-link[data-team]');
    if (!el) return;
    const anchor = TEAM_ANCHORS[el.dataset.team];
    if (anchor) showMatchDetails('pages/team.html?id=' + anchor);
});
(function () {
    const st = document.createElement('style');
    st.textContent = '.team-link{cursor:pointer;text-decoration:underline;text-decoration-color:#D4A845;text-underline-offset:3px}.team-link:hover{color:#B8892E}';
    document.head.appendChild(st);
})();
