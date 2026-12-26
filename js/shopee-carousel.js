/**
 * Shopee 商品輪播模組
 * 用於展示飛鏢相關商品推薦
 */

(function() {
    'use strict';

    // ========== 輪播設定 ==========
    const config = {
        itemsPerView: 2,
        itemsPerViewMobile: 2,
        autoPlayInterval: 5000,
        enableAutoPlay: true
    };

    let currentIndex = 0;
    let autoPlayTimer = null;
    let products = [];

    // ========== 初始化 ==========
    function init() {
        console.log('🛒 Shopee 輪播初始化中...');
        
        fetchProducts()
            .then(data => {
                products = data;
                renderCarousel();
                setupEventListeners();
                if (config.enableAutoPlay) {
                    startAutoPlay();
                }
                console.log('✅ Shopee 輪播初始化完成');
            })
            .catch(error => {
                // 抓不到真商品就整塊收起來，不顯示假商品
                console.warn('⚠️ Shopee 商品獲取失敗，隱藏輪播:', error.message);
                const section = document.getElementById('shopee-carousel');
                if (section) section.style.display = 'none';
            });
    }

    // ========== 洗牌（Fisher-Yates）==========
    function shuffleArray(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    // ========== 從 API 獲取商品 ==========
    // 只放「S-DARTS TAIWAN」賣場（shopee.tw/sdarts7644，編號 80736174）的商品；
    // 用編號抓不到時，後端會退回關鍵字搜尋。順序由每個訪客的瀏覽器各自洗牌，
    // API 回應快取 1 小時。
    async function fetchProducts() {
        const response = await fetch('/api/shopee-products?shopId=80736174&keyword=S-DARTS&seller=S-DARTS&limit=50');
        if (!response.ok) throw new Error(`API 請求失敗: ${response.status}`);
        const data = await response.json();
        if (!data.products || !data.products.length) throw new Error('沒有獲取到商品');
        return shuffleArray(data.products);
    }

    // ========== 渲染輪播 ==========
    function renderCarousel() {
        const track = document.getElementById('shopee-track');
        const dotsContainer = document.getElementById('shopee-dots');
        
        if (!track) {
            console.warn('找不到輪播軌道元素');
            return;
        }

        track.innerHTML = products.map(product => createProductCard(product)).join('');

        const itemsPerView = getItemsPerView();
        applyCardWidth(track, itemsPerView);
        const totalPages = Math.ceil(products.length / itemsPerView);
        
        if (dotsContainer) {
            dotsContainer.innerHTML = Array.from({ length: totalPages }, (_, i) => 
                `<div class="shopee-dot${i === 0 ? ' active' : ''}" data-index="${i}"></div>`
            ).join('');
        }

        updateCarouselPosition();
    }

    // ========== 精算卡片實際寬度 ==========
    // 這是一個「30 張卡片攤平成一整排、用 overflow:hidden 裁切、靠 translateX
    // 滑動」的輪播，track 本身允許內容溢位（卡片 flex-shrink:0 不會被壓縮）。
    // 在這種會溢位的 flex 容器裡，CSS 百分比 flex-basis（calc(50% - 5px)）
    // 算出來的寬度基準跟容器實際可視寬度會對不上（親測溢位達 20px），
    // 導致每排第二張卡片的右側被容器邊界裁掉一截、文字被切字。
    // 直接用 JS 量出容器真正的可視寬度，扣掉 gap 再精算，透過 CSS 變數
    // 指定成明確的 px 值，繞開這個 flex 百分比在溢位情境下不可靠的問題。
    function applyCardWidth(track, itemsPerView) {
        const container = track.parentElement;
        if (!container) return;
        const containerWidth = container.clientWidth;
        const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 0;
        const cardWidth = (containerWidth - gap * (itemsPerView - 1)) / itemsPerView;
        track.style.setProperty('--shopee-card-width', `${cardWidth}px`);
    }

    // ========== 創建商品卡片 HTML ==========
    function createProductCard(product) {
        const discountBadge = product.discount 
            ? `<span class="product-discount-badge">-${product.discount}%</span>` 
            : '';
        
        const originalPriceHtml = product.originalPrice 
            ? `<span class="product-original-price">$${product.originalPrice}</span>` 
            : '';

        const soldText = product.sold >= 1000 
            ? `${(product.sold / 1000).toFixed(1)}k 已售` 
            : (product.sold ? `${product.sold} 已售` : 'S-DARTS');

        // sub_id 追蹤已經在後端用 generateShortLink mutation 產生時就帶進去了
        // （直接在網址後面手動接 ?sub_id1=index 蝦皮後台不會認，點擊報告的
        // Sub_id 欄位會整欄是空的，實測驗證過），這裡直接用就好
        const urlWithSubId = product.url;

        return `
            <a href="${urlWithSubId}" target="_blank" rel="noopener noreferrer" class="shopee-product-card" onclick="if(window.gtag) gtag('event', 'click_shopee_product', { 'event_category': 'Shopee', 'event_label': '${product.name.replace(/'/g, "\\'")}', 'shopee_url': '${urlWithSubId}', 'page_source': window.location.pathname });">
                <div class="product-image-container">
                    <img src="${product.image}" alt="${product.name}" class="product-image" loading="lazy" width="100" height="100"
                         onerror="this.onerror=null; this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22100%22 height=%22100%22 viewBox=%220 0 100 100%22%3E%3Crect fill=%22%23EE4D2D%22 width=%22100%22 height=%22100%22/%3E%3Ctext x=%2250%22 y=%2255%22 text-anchor=%22middle%22 fill=%22white%22 font-size=%2214%22 font-family=%22sans-serif%22%3E商品%3C/text%3E%3C/svg%3E';">
                    ${discountBadge}
                </div>
                <div class="product-info">
                    <div class="product-name">${product.name}</div>
                    <div class="product-price-row">
                        <span class="product-price">$${product.price}</span>
                        ${originalPriceHtml}
                    </div>
                    <div class="product-sold">${soldText}</div>
                </div>
            </a>
        `;
    }

    // ========== 設置事件監聽 ==========
    function setupEventListeners() {
        const prevBtn = document.getElementById('shopee-prev');
        const nextBtn = document.getElementById('shopee-next');
        const dotsContainer = document.getElementById('shopee-dots');
        const section = document.querySelector('.shopee-carousel-section');

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                goToPrev();
                resetAutoPlay();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                goToNext();
                resetAutoPlay();
            });
        }

        if (dotsContainer) {
            dotsContainer.addEventListener('click', (e) => {
                if (e.target.classList.contains('shopee-dot')) {
                    const index = parseInt(e.target.dataset.index, 10);
                    goToPage(index);
                    resetAutoPlay();
                }
            });
        }

        if (section) {
            section.addEventListener('mouseenter', stopAutoPlay);
            section.addEventListener('mouseleave', () => {
                if (config.enableAutoPlay) startAutoPlay();
            });
        }

        window.addEventListener('resize', debounce(() => {
            renderCarousel();
        }, 250));
    }

    // ========== 輪播導航 ==========
    function goToPrev() {
        const itemsPerView = getItemsPerView();
        const maxIndex = Math.ceil(products.length / itemsPerView) - 1;
        currentIndex = currentIndex > 0 ? currentIndex - 1 : maxIndex;
        updateCarouselPosition();
    }

    function goToNext() {
        const itemsPerView = getItemsPerView();
        const maxIndex = Math.ceil(products.length / itemsPerView) - 1;
        currentIndex = currentIndex < maxIndex ? currentIndex + 1 : 0;
        updateCarouselPosition();
    }

    function goToPage(index) {
        currentIndex = index;
        updateCarouselPosition();
    }

    // ========== 更新輪播位置 ==========
    function updateCarouselPosition() {
        const track = document.getElementById('shopee-track');
        const dots = document.querySelectorAll('.shopee-dot');
        
        if (!track) return;

        const itemsPerView = getItemsPerView();
        const cardWidth = track.querySelector('.shopee-product-card')?.offsetWidth || 150;
        // 直接讀 CSS 實際的 gap，不要寫死數字——之前寫死 15 但 CSS 其實是 10，
        // 兩邊對不上，每翻一頁多位移一點，滑久了就會偷看到下一張卡片的開頭
        const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 0;
        const offset = currentIndex * itemsPerView * (cardWidth + gap);
        
        track.style.transform = `translateX(-${offset}px)`;

        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === currentIndex);
        });
    }

    // ========== 自動播放 ==========
    function startAutoPlay() {
        stopAutoPlay();
        autoPlayTimer = setInterval(goToNext, config.autoPlayInterval);
    }

    function stopAutoPlay() {
        if (autoPlayTimer) {
            clearInterval(autoPlayTimer);
            autoPlayTimer = null;
        }
    }

    function resetAutoPlay() {
        if (config.enableAutoPlay) {
            stopAutoPlay();
            startAutoPlay();
        }
    }

    // ========== 工具函數 ==========
    function getItemsPerView() {
        return window.innerWidth <= 768 ? config.itemsPerViewMobile : config.itemsPerView;
    }

    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // ========== DOM 載入完成後初始化 ==========
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    window.ShopeeCarousel = {
        refresh: renderCarousel,
        next: goToNext,
        prev: goToPrev,
        goToPage: goToPage
    };

})();
