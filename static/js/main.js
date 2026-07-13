// static/js/main.js

let globalData = []; 
let currentData = []; 

const formatMoneyShort = (amount) => {
    if (amount >= 1e9) return (amount / 1e9).toFixed(1) + ' Tỷ';
    if (amount >= 1e6) return (amount / 1e6).toFixed(1) + ' Tr';
    return new Intl.NumberFormat('vi-VN').format(amount);
};
const formatMoney = (amount) => { return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount); };
const formatKG = (amount) => { return new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount) + ' kg'; };

const formatMoneyMillions = (amount) => {
    if (amount === 0) return "0 Tr ₫";
    return new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 2 }).format(amount / 1000000) + ' Tr ₫';
};

const dropdownConfig = [
    { id: 'sel-month', key: 'Calendar Year/Month' },
    { id: 'sel-region', key: 'Region' },
    { id: 'sel-province', key: 'Tên tỉnh' },
    { id: 'sel-store-model', key: 'Store by Model' },
    { id: 'sel-store', key: 'Store' },
    { id: 'sel-store-code', key: 'Code' }, // Dòng mới thêm vào
    { id: 'sel-tenkh', key: 'Tên KH' },
    { id: 'sel-makh', key: 'Mã KH' },
    { id: 'sel-brand', key: 'Brand' },
    { id: 'sel-brand2', key: 'Brand 2' },
    { id: 'sel-category', key: 'MCH3 - Category' },
    { id: 'sel-subcat', key: 'MCH4 - SubCategory' },
    { id: 'sel-mch5', key: 'MCH5 - MC' },
    { id: 'sel-groupsku', key: 'Group SKU' },
    { id: 'sel-sku', key: 'SKU' },
    { id: 'sel-article', key: 'Article' }
];

const uiElements = {};
window.filterSelections = {};
dropdownConfig.forEach(cfg => { window.filterSelections[cfg.id] = ['ALL']; });

document.addEventListener("DOMContentLoaded", async () => {
    const loader = document.getElementById('loading');
    const hideLoader = () => {
        if(loader) { loader.style.opacity = '0'; setTimeout(() => loader.style.display = 'none', 300); }
    };

    try {
        dropdownConfig.forEach(cfg => { uiElements[cfg.id] = document.getElementById(cfg.id); });

        const response = await fetch('/api/master-data');
        const json = await response.json();

        if (json.status === "success") {
            // Tiền chuẩn hóa dữ liệu ngay từ đầu để tốc độ lọc O(1) đạt cực đại
            globalData = json.data.details.map(row => {
                dropdownConfig.forEach(cfg => {
                    let val = row[cfg.key];
                    if (val === null || val === undefined || val === "") {
                        row[cfg.key] = "Chưa phân loại";
                    } else if (typeof val === 'string') {
                        row[cfg.key] = val.trim();
                    } else {
                        row[cfg.key] = String(val).trim();
                    }
                });
                return row;
            });
            
            currentData = [...globalData];
            initDropdownsFast(); 
            updateDashboard(); 
            hideLoader(); 
        } else {
            hideLoader(); 
            alert("Lỗi từ server: " + json.message + "\n\nVui lòng chạy lại file data_engine.py!");
        }
    } catch (error) { 
        hideLoader(); 
        console.error("Lỗi Fetch Data:", error); 
        alert("Lỗi kết nối Hệ thống Dữ liệu. Vui lòng kiểm tra lại Terminal/Console!");
    }
});

function initDropdownsFast() {
    let sets = {};
    dropdownConfig.forEach(cfg => sets[cfg.key] = new Set());

    for (let i = 0; i < globalData.length; i++) {
        let item = globalData[i];
        dropdownConfig.forEach(cfg => {
            sets[cfg.key].add(item[cfg.key]);
        });
    }

    dropdownConfig.forEach(cfg => {
        let uniqueArr = [...sets[cfg.key]].sort();
        populatePremiumDropdown(cfg.id, uniqueArr);
    });
}

function getUniqueValuesFast(data, key) {
    let s = new Set();
    for (let i = 0; i < data.length; i++) {
        s.add(data[i][key]);
    }
    return [...s].sort();
}

function populatePremiumDropdown(elementId, values) {
    let container = document.getElementById(elementId);
    if (!container) return;

    let previouslySelected = window.filterSelections[elementId] || ['ALL'];
    let currentSelected = previouslySelected.includes('ALL') ? ['ALL'] : previouslySelected.filter(v => values.includes(v));
    window.filterSelections[elementId] = currentSelected;

    let isAllSelected = currentSelected.includes('ALL');

    container.innerHTML = `
        <div class="premium-select-trigger">
            <span class="premium-select-text">Tất cả</span>
            <i class="fa-solid fa-chevron-down"></i>
        </div>
        <div class="premium-select-dropdown">
            <div class="premium-select-search">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="text" placeholder="Tìm kiếm nhanh...">
            </div>
            <div class="premium-select-options">
                <div class="premium-select-option ${isAllSelected ? 'selected' : ''}" data-value="ALL" data-search="tất cả all">
                    <input type="checkbox" ${isAllSelected ? 'checked' : ''}>
                    <span>Tất cả</span>
                </div>
                ${values.map(val => {
                    // Khi "Tất cả" được chọn, toàn bộ item bên dưới đều hiển thị trạng thái checked giống Excel
                    let isSel = isAllSelected || currentSelected.includes(val);
                    return `
                        <div class="premium-select-option ${isSel ? 'selected' : ''}" data-value="${val}" data-search="${String(val).toLowerCase()}">
                            <input type="checkbox" ${isSel ? 'checked' : ''}>
                            <span>${val}</span>
                        </div>
                    `;
                }).join('')}
            </div>
        </div>
    `;

    updateTriggerText(elementId);
    setupDropdownEvents(elementId);
}

function setupDropdownEvents(elementId) {
    let container = document.getElementById(elementId);
    let trigger = container.querySelector('.premium-select-trigger');
    let searchInput = container.querySelector('.premium-select-search input');
    let optionsContainer = container.querySelector('.premium-select-options');
    
    // Đóng/Mở Dropdown
    trigger.onclick = (e) => {
        e.stopPropagation();
        document.querySelectorAll('.premium-select-box').forEach(box => {
            if (box.id !== elementId) box.classList.remove('active');
        });
        container.classList.toggle('active');
        if (container.classList.contains('active')) {
            searchInput.focus();
        }
    };

    searchInput.onclick = (e) => e.stopPropagation();
    
    // Tối ưu tìm kiếm: Cache danh sách DOM element để không phải querySelectorAll liên tục khi gõ
    let allOptions = Array.from(optionsContainer.getElementsByClassName('premium-select-option'));
    searchInput.oninput = () => {
        let q = searchInput.value.trim().toLowerCase();
        for (let i = 0; i < allOptions.length; i++) {
            let opt = allOptions[i];
            let isAll = opt.getAttribute('data-value') === 'ALL';
            let match = opt.getAttribute('data-search').includes(q);
            opt.style.display = (isAll || match) ? 'flex' : 'none';
        }
    };

    // EVENT DELEGATION: Chỉ dùng 1 listener duy nhất cho toàn bộ danh sách thay vì lặp qua từng item
    optionsContainer.onclick = (e) => {
        e.stopPropagation();
        let opt = e.target.closest('.premium-select-option');
        if (!opt) return;

        let val = opt.getAttribute('data-value');
        let chk = opt.querySelector('input[type="checkbox"]');
        if (e.target !== chk) chk.checked = !chk.checked;

        let selected = window.filterSelections[elementId] || [];
        let allOpt = optionsContainer.querySelector('[data-value="ALL"]');
        let allValues = allOptions.filter(o => o.getAttribute('data-value') !== 'ALL')
                                  .map(o => o.getAttribute('data-value'));

        if (val === 'ALL') {
            if (chk.checked) {
                selected = ['ALL'];
                allOptions.forEach(o => {
                    o.querySelector('input').checked = true;
                    o.classList.add('selected');
                });
            } else {
                selected = [];
                allOptions.forEach(o => {
                    o.querySelector('input').checked = false;
                    o.classList.remove('selected');
                });
            }
        } else {
            if (selected.includes('ALL')) {
                selected = [...allValues];
                allOpt.querySelector('input').checked = false;
                allOpt.classList.remove('selected');
            }

            if (chk.checked) {
                if (!selected.includes(val)) selected.push(val);
                opt.classList.add('selected');
            } else {
                selected = selected.filter(v => v !== val);
                opt.classList.remove('selected');
            }

            if (selected.length === allValues.length && allValues.length > 0) {
                selected = ['ALL'];
                allOpt.querySelector('input').checked = true;
                allOpt.classList.add('selected');
            } else if (selected.length === 0) {
                allOpt.querySelector('input').checked = false;
                allOpt.classList.remove('selected');
            }
        }

        window.filterSelections[elementId] = selected;
        updateTriggerText(elementId);
        applyFilters(elementId);
    };
}

function updateTriggerText(elementId) {
    let container = document.getElementById(elementId);
    let txtEl = container.querySelector('.premium-select-text');
    let selected = window.filterSelections[elementId] || ['ALL'];

    if (selected.includes('ALL')) {
        txtEl.innerText = "Tất cả";
    } else if (selected.length === 0) {
        txtEl.innerText = "Chưa chọn (0)";
    } else if (selected.length === 1) {
        txtEl.innerText = selected[0];
    } else {
        txtEl.innerText = `Đã chọn (${selected.length})`;
    }
}

document.addEventListener('click', () => {
    document.querySelectorAll('.premium-select-box').forEach(box => box.classList.remove('active'));
});

let renderTimeout = null;

function applyFilters(changedFrom) {
    let selectedRegions = window.filterSelections['sel-region'] || ['ALL'];
    let selectedProvinces = window.filterSelections['sel-province'] || ['ALL'];

    // Lọc tập con phụ thuộc (Cascading dropdowns)
    if (changedFrom === 'sel-region' || changedFrom === 'sel-province') {
        let geoTemp = globalData;
        if (!selectedRegions.includes('ALL')) {
            let regSet = new Set(selectedRegions);
            geoTemp = geoTemp.filter(d => regSet.has(d['Region']));
        }
        if (changedFrom === 'sel-province' && !selectedProvinces.includes('ALL')) {
            let provSet = new Set(selectedProvinces);
            geoTemp = geoTemp.filter(d => provSet.has(d['Tên tỉnh']));
        }
        
        if (changedFrom === 'sel-region') {
            populatePremiumDropdown('sel-province', getUniqueValuesFast(geoTemp, 'Tên tỉnh'));
        }
        populatePremiumDropdown('sel-store', getUniqueValuesFast(geoTemp, 'Store'));
        populatePremiumDropdown('sel-store-code', getUniqueValuesFast(geoTemp, 'Code'));
    }

    // Xây dựng danh sách bộ lọc kích hoạt
    let activeFilters = [];
    for (let i = 0; i < dropdownConfig.length; i++) {
        let cfg = dropdownConfig[i];
        let selectedVals = window.filterSelections[cfg.id];
        if (selectedVals && !selectedVals.includes('ALL')) {
            activeFilters.push({ key: cfg.key, set: new Set(selectedVals) });
        }
    }

    // Tối ưu High-Performance Short-Circuit Filter
    if (activeFilters.length === 0) {
        currentData = globalData; // Đừng copy [...globalData], chỉ cần gán tham chiếu để tiết kiệm RAM
    } else {
        let numFilters = activeFilters.length;
        currentData = globalData.filter(d => {
            // Kiểm tra tuần tự, nếu sai 1 chiều -> loại ngay lập tức (không chạy các vòng lặp sau)
            for (let i = 0; i < numFilters; i++) {
                if (!activeFilters[i].set.has(d[activeFilters[i].key])) {
                    return false;
                }
            }
            return true;
        });
    }

    // Nâng Debounce lên 60ms để chống nghẽn CPU khi người dùng click liên tục
    if (renderTimeout) clearTimeout(renderTimeout);
    renderTimeout = setTimeout(() => {
        // Sử dụng requestAnimationFrame để trình duyệt xếp lịch render mượt mà nhất
        requestAnimationFrame(() => {
            updateDashboard();
        });
    }, 60);
}

function updateDashboard() {
    let isFirstLoad = arguments[0] === true;

    // Khởi tạo các biến tích lũy KPI
    let totalRev = 0; let totalShrink = 0; let totalQtyKG = 0; 
    let totalSalesValue = 0; let totalDiscount = 0; let totalShrinkRev = 0;
    let opDaysMap = {};

    // Cấu hình chiều nhóm của biểu đồ Dynamic
    let groupKey = 'Region';
    let currentRegs = window.filterSelections['sel-region'] || ['ALL'];
    let currentProvs = window.filterSelections['sel-province'] || ['ALL'];
    if (!currentRegs.includes('ALL') && currentProvs.includes('ALL')) {
        groupKey = 'Tên tỉnh';
    } else if (!currentProvs.includes('ALL')) {
        groupKey = 'Store';
    }

    let dynamicMap = {}; let categoryMap = {};

    // Đọc các chiều động cấu trúc cây và phân tích giá
    let priceDim = document.getElementById('sel-price-dim') ? document.getElementById('sel-price-dim').value : 'MCH4 - SubCategory';
    let priceCategoryMap = {};
    let storeMap = {};

    let geoDynamicKey = document.getElementById('sel-pivot-geo') ? document.getElementById('sel-pivot-geo').value : 'MCH4 - SubCategory';
    window.pivotNodes['geo'] = {};
    let geoRootId = 'geo-root';
    let geoRoot = { id: geoRootId, name: 'TỔNG TOÀN QUỐC', level: 0, path: geoRootId, children: {}, m: { rev: 0, shrink: 0, qty: 0, salesVal: 0, discount: 0, shrinkRev: 0 }, opMap: {} };
    let geoPathMap = {};
    let geoUIdx = 0;

    let prodDynamicKey = document.getElementById('sel-pivot-prod') ? document.getElementById('sel-pivot-prod').value : 'ALL';
    window.pivotNodes['prod'] = {};
    let prodRootId = 'prod-root';
    let prodRoot = { id: prodRootId, name: 'TỔNG CẤU TRÚC SẢN PHẨM', level: 0, path: prodRootId, children: {}, m: { rev: 0, shrink: 0, qty: 0, salesVal: 0, discount: 0, shrinkRev: 0 }, opMap: {} };
    let prodPathMap = {};
    let prodUIdx = 0;

    // ==========================================
    // KHỐI LỆNH TRỌNG TÂM: DUYỆT 1 VÒNG DUY NHẤT (SINGLE PASS ENGINE)
    // ==========================================
    let len = currentData.length;
    for (let i = 0; i < len; i++) {
        let d = currentData[i];
        let rev = d['Revenue'] || 0;
        let shrink = d['Shrinkage Value'] || 0;
        let qty = d['Sales_Qty_KG'] || 0; 
        let salesVal = d['Sales_Value'] || 0;
        let discount = d['Discount_Value'] || 0;
        let shrinkRev = d['Shrinkage_Revenue'] || 0;
        let opDays = d['Operation_Days'] || 0;
        
        totalRev += rev;
        totalShrink += shrink;
        totalQtyKG += qty;
        totalSalesValue += salesVal;
        totalDiscount += discount;
        totalShrinkRev += shrinkRev;
        
        let storeCode = d['Code'];
        let storeMonthKey = d['Calendar Year/Month'] + '_' + storeCode;
        if (storeMonthKey !== 'Chưa phân loại_Chưa phân loại') {
            opDaysMap[storeMonthKey] = opDaysMap[storeMonthKey] > opDays ? opDaysMap[storeMonthKey] : opDays;
        }

        // Tích lũy chart dynamic & category
        let gVal = d[groupKey];
        if (!dynamicMap[gVal]) dynamicMap[gVal] = { rev: 0, shrink: 0 };
        dynamicMap[gVal].rev += rev;
        dynamicMap[gVal].shrink += shrink;

        let cat = d['MCH4 - SubCategory'];
        categoryMap[cat] = (categoryMap[cat] || 0) + shrink;

        // Tích lũy bảng so sánh giá Apple-to-Apple
        let pDimVal = d[priceDim];
        let rawBrand = d['Brand 2'].toUpperCase();
        let matchedBrand = null;
        if (rawBrand === 'WINECO') matchedBrand = 'Wineco';
        else if (rawBrand === 'FRESH+') matchedBrand = 'FRESH+';
        else if (rawBrand === 'LOCAL') matchedBrand = 'LOCAL';
        else if (rawBrand === 'NOBRAND') matchedBrand = 'NOBRAND';

        if (matchedBrand) {
            if (!priceCategoryMap[pDimVal]) {
                priceCategoryMap[pDimVal] = {
                    'Wineco': { val: 0, dis: 0, qty: 0 }, 'FRESH+': { val: 0, dis: 0, qty: 0 },
                    'LOCAL': { val: 0, dis: 0, qty: 0 }, 'NOBRAND': { val: 0, dis: 0, qty: 0 }
                };
            }
            priceCategoryMap[pDimVal][matchedBrand].val += salesVal;
            priceCategoryMap[pDimVal][matchedBrand].dis += discount;
            priceCategoryMap[pDimVal][matchedBrand].qty += qty;
        }

        // Tích lũy danh sách cửa hàng (Top 10)
        let store = d['Store'];
        if (!storeMap[store]) {
            storeMap[store] = { prov: d['Tên tỉnh'], qty: 0, rev: 0, shrink: 0, salesVal: 0, discount: 0, shrinkRev: 0 };
        }
        let sM = storeMap[store];
        sM.qty += qty; sM.rev += rev; sM.shrink += shrink; sM.salesVal += salesVal; sM.discount += discount; sM.shrinkRev += shrinkRev;

        // Xây dựng cây địa lý Geo Tree
        let geoCurr = geoRoot;
        geoRoot.m.rev += rev; geoRoot.m.shrink += shrink; geoRoot.m.qty += qty; geoRoot.m.salesVal += salesVal; geoRoot.m.discount += discount; geoRoot.m.shrinkRev += shrinkRev;
        if (storeMonthKey !== 'Chưa phân loại_Chưa phân loại') geoRoot.opMap[storeMonthKey] = geoRoot.opMap[storeMonthKey] > opDays ? geoRoot.opMap[storeMonthKey] : opDays;

        let geoLevels = [d['Region'], d['Tên tỉnh'], store, d[geoDynamicKey]];
        for (let l = 0; l < 4; l++) {
            let lvl = geoLevels[l];
            let lvlKey = geoCurr.id + '|||' + lvl;
            if (!geoPathMap[lvlKey]) { geoUIdx++; geoPathMap[lvlKey] = 'geo-node-' + geoUIdx; }
            let nodeId = geoPathMap[lvlKey];

            if (!geoCurr.children[lvl]) {
                geoCurr.children[lvl] = {
                    id: nodeId, name: lvl, level: l + 1, path: geoCurr.path + '/' + nodeId, children: {},
                    m: { rev: 0, shrink: 0, qty: 0, salesVal: 0, discount: 0, shrinkRev: 0 }, opMap: {}
                };
                window.pivotNodes['geo'][nodeId] = geoCurr.children[lvl];
            }
            geoCurr = geoCurr.children[lvl];
            geoCurr.m.rev += rev; geoCurr.m.shrink += shrink; geoCurr.m.qty += qty; geoCurr.m.salesVal += salesVal; geoCurr.m.discount += discount; geoCurr.m.shrinkRev += shrinkRev;
            if (storeMonthKey !== 'Chưa phân loại_Chưa phân loại') geoCurr.opMap[storeMonthKey] = geoCurr.opMap[storeMonthKey] > opDays ? geoCurr.opMap[storeMonthKey] : opDays;
        }

        // Xây dựng cây cấu trúc sản phẩm Product Tree
        let prodCurr = prodRoot;
        prodRoot.m.rev += rev; prodRoot.m.shrink += shrink; prodRoot.m.qty += qty; prodRoot.m.salesVal += salesVal; prodRoot.m.discount += discount; prodRoot.m.shrinkRev += shrinkRev;
        if (storeMonthKey !== 'Chưa phân loại_Chưa phân loại') prodRoot.opMap[storeMonthKey] = prodRoot.opMap[storeMonthKey] > opDays ? prodRoot.opMap[storeMonthKey] : opDays;

        let prodLevels = [];
        if (prodDynamicKey !== 'ALL') { prodLevels.push(d[prodDynamicKey]); }
        prodLevels.push(d['Brand 2'], d['Brand'], d['MCH4 - SubCategory'], d['MCH5 - MC'], d['Group SKU'], d['SKU']);
        let pLen = prodLevels.length;
        for (let l = 0; l < pLen; l++) {
            let lvl = prodLevels[l];
            let lvlKey = prodCurr.id + '|||' + lvl;
            if (!prodPathMap[lvlKey]) { prodUIdx++; prodPathMap[lvlKey] = 'prod-node-' + prodUIdx; }
            let nodeId = prodPathMap[lvlKey];

            if (!prodCurr.children[lvl]) {
                prodCurr.children[lvl] = {
                    id: nodeId, name: lvl, level: l + 1, path: prodCurr.path + '/' + nodeId, children: {},
                    m: { rev: 0, shrink: 0, qty: 0, salesVal: 0, discount: 0, shrinkRev: 0 }, opMap: {}
                };
                window.pivotNodes['prod'][nodeId] = prodCurr.children[lvl];
            }
            prodCurr = prodCurr.children[lvl];
            prodCurr.m.rev += rev; prodCurr.m.shrink += shrink; prodCurr.m.qty += qty; prodCurr.m.salesVal += salesVal; prodCurr.m.discount += discount; prodCurr.m.shrinkRev += shrinkRev;
            if (storeMonthKey !== 'Chưa phân loại_Chưa phân loại') prodCurr.opMap[storeMonthKey] = prodCurr.opMap[storeMonthKey] > opDays ? prodCurr.opMap[storeMonthKey] : opDays;
        }
    }

    window.pivotNodes['geo'][geoRootId] = geoRoot;
    window.pivotNodes['prod'][prodRootId] = prodRoot;

    // Lưu bộ đệm tính toán để các hàm render thứ cấp lấy ra xài ngay lập tức mà không loop lại dữ liệu
    window.cachedPrecomputedData = {
        groupKey, titleStr: groupKey === 'Region' ? 'Theo Miền' : (groupKey === 'Tên tỉnh' ? 'Theo Tỉnh' : 'Theo Cửa Hàng'),
        dynamicMap, categoryMap, priceCategoryMap, storeMap, geoRoot, prodRoot, geoRootId, prodRootId, priceDim, geoDynamicKey, prodDynamicKey
    };

    // Đổ dữ liệu lên khối thẻ KPI (Tốc độ render O(1))
    let totalOpDays = Object.values(opDaysMap).reduce((a, b) => a + b, 0);
    let shrinkPct = totalRev > 0 ? (totalShrink / totalRev) * 100 : (totalShrink > 0 ? 100 : 0);
    let shrinkRevPct = totalShrinkRev > 0 ? (totalShrink / totalShrinkRev) * 100 : (totalShrink > 0 ? 100 : 0);
    let consumerPrice = totalQtyKG > 0 ? (totalSalesValue + totalDiscount) / totalQtyKG : 0;
    let avgSalePerDay = totalOpDays > 0 ? totalQtyKG / totalOpDays : 0;

    document.getElementById('kpi-revenue').innerText = formatMoneyMillions(totalRev);
    document.getElementById('kpi-qty-kg').innerText = formatKG(totalQtyKG); 
    document.getElementById('kpi-shrink-val').innerText = formatMoneyMillions(totalShrink);
    document.getElementById('kpi-shrink-revenue').innerText = formatMoneyMillions(totalShrinkRev);
    document.getElementById('kpi-shrink-rev-pct').innerText = shrinkRevPct.toFixed(2) + "%";
    
    const kpiPctEl = document.getElementById('kpi-shrink-pct');
    kpiPctEl.innerText = shrinkPct.toFixed(2) + "%";
    kpiPctEl.className = shrinkPct > 5 ? 'kpi-value val-danger' : 'kpi-value val-teal';

    document.getElementById('kpi-sales-value').innerText = formatMoneyMillions(totalSalesValue);
    document.getElementById('kpi-discount-value').innerText = formatMoneyMillions(totalDiscount);
    document.getElementById('kpi-consumer-price').innerText = new Intl.NumberFormat('vi-VN').format(Math.round(consumerPrice)) + ' ₫/kg';
    document.getElementById('kpi-avg-sale-day').innerText = formatKG(avgSalePerDay) + '/ngày';

    // Điều phối bất đồng bộ giúp thanh cuộn / nút click không bị đứng hình
    if (isFirstLoad) {
        renderCharts();
        renderTop10();
        setTimeout(() => {
            requestAnimationFrame(() => {
                renderGeoPivotTable(); renderProdPivotTable();
            });
        }, 50);
    } else {
        requestAnimationFrame(() => {
            renderCharts();
            renderTop10();
            renderGeoPivotTable();
            renderProdPivotTable();
        });
    }
}

function renderCharts() {
    let cache = window.cachedPrecomputedData;
    if (!cache) return;

    // Đánh chặn nếu người dùng thay đổi bộ lọc kính phân tích giá trực tiếp mà chưa qua Single-Pass
    let currentPriceDim = document.getElementById('sel-price-dim') ? document.getElementById('sel-price-dim').value : 'MCH4 - SubCategory';
    if (cache.priceDim !== currentPriceDim) {
        updateDashboard(); return;
    }

    document.getElementById('chart-dynamic-title').innerHTML = `<i class="fa-solid fa-chart-column" style="color: var(--brand-primary);"></i> Tương quan Doanh thu & Hỏng hủy (${cache.titleStr})`;

    let groups = Object.keys(cache.dynamicMap);
    let revData = groups.map(g => cache.dynamicMap[g].rev);
    let shrinkData = groups.map(g => cache.dynamicMap[g].shrink);

    let traceRev = { 
        x: groups, y: revData, name: 'Doanh Thu', type: 'bar', 
        marker: { color: 'rgba(22, 163, 74, 0.85)', line: {color: '#15803d', width: 1.5} },
        text: revData.map(formatMoneyShort), textposition: 'auto', hoverinfo: 'x+y'
    };
    let traceShrink = { 
        x: groups, y: shrinkData, name: 'Giá Trị Hủy', type: 'bar', 
        marker: { color: 'rgba(239, 68, 68, 0.85)', line: {color: '#dc2626', width: 1.5} },
        text: shrinkData.map(formatMoneyShort), textposition: 'auto', hoverinfo: 'x+y'
    };
    
    let layoutDynamic = {
        barmode: 'group', margin: { t: 20, l: 40, r: 20, b: 60 },
        legend: { orientation: 'h', y: -0.2, font: {family: 'Inter', color: '#64748b'} }, 
        paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
        font: { family: 'Inter', color: '#064e3b' },
        xaxis: { showgrid: false, tickangle: -45 },
        yaxis: { showgrid: true, gridcolor: '#e2e8f0', zerolinecolor: '#cbd5e1' }
    };
    Plotly.react('chart-dynamic', [traceRev, traceShrink], layoutDynamic, {responsive: true, displayModeBar: false});

    let categories = Object.keys(cache.categoryMap);
    let catShrinkData = categories.map(c => cache.categoryMap[c]);
    
    if (catShrinkData.reduce((a, b) => a + b, 0) === 0) {
        categories = ['Bình an (Không hỏng)']; catShrinkData = [1];
    }

    let traceCategory = [{
        labels: categories, values: catShrinkData, type: 'pie', hole: 0.5, 
        textinfo: 'percent', hoverinfo: 'label+value+percent',
        marker: { 
            colors: ['#16a34a', '#f59e0b', '#ef4444', '#14b8a6', '#6366f1', '#f43f5e', '#0ea5e9'],
            line: {color: '#ffffff', width: 2}
        }
    }];
    
    let layoutCategory = { 
        margin: { t: 20, l: 20, r: 20, b: 20 }, 
        showlegend: true, legend: { orientation: 'h', y: -0.1 },
        paper_bgcolor: 'rgba(0,0,0,0)', font: { family: 'Inter', color: '#064e3b' }
    };
    Plotly.react('chart-category', traceCategory, layoutCategory, {responsive: true, displayModeBar: false});
    
    // RENDER BIỂU ĐỒ GIÁ TIÊU CHUẨN CAO (APPLE-TO-APPLE)
    let targetBrands = ['Wineco', 'FRESH+', 'LOCAL', 'NOBRAND'];
    let catArr = [];

    for (let cat in cache.priceCategoryMap) {
        let catData = cache.priceCategoryMap[cat];
        let prices = {};
        if (catData['Wineco'] && catData['Wineco'].qty > 0) { // Chỉ giữ lại các ngành có Wineco kinh doanh
            targetBrands.forEach(b => {
                prices[b] = catData[b].qty > 0 ? (catData[b].val + catData[b].dis) / catData[b].qty : 0;
            });
            catArr.push({ category: cat, prices: prices });
        }
    }

    catArr.sort((a, b) => a.prices['Wineco'] - b.prices['Wineco']);
    const truncate = (str, n) => { let s = String(str || ''); return (s.length > n) ? s.substring(0, n - 3) + '...' : s; };
    let yCategories = catArr.map(item => truncate(item.category, 25));

    let traces = [];
    let brandStyles = {
        'Wineco':  { color: 'rgba(16, 185, 129, 1)',   border: '#059669', textColor: '#ffffff' }, 
        'FRESH+':  { color: 'rgba(14, 165, 233, 0.85)', border: '#0284c7', textColor: '#ffffff' }, 
        'LOCAL':   { color: 'rgba(245, 158, 11, 0.85)', border: '#d97706', textColor: '#ffffff' }, 
        'NOBRAND': { color: 'rgba(226, 232, 240, 0.9)', border: '#cbd5e1', textColor: '#334155' }  
    };

    targetBrands.forEach(brand => {
        let xData = catArr.map(item => item.prices[brand]);
        let textData = xData.map(val => val > 0 ? new Intl.NumberFormat('vi-VN').format(Math.round(val)) : '');
        let style = brandStyles[brand];

        traces.push({
            name: brand, x: xData, y: yCategories, type: 'bar', orientation: 'h', 
            marker: { color: style.color, line: { color: style.border, width: 1.5 } },
            text: textData, textposition: 'auto',
            textfont: { family: 'Plus Jakarta Sans', size: 11, weight: 700, color: style.textColor },
            hovertemplate: `<b>${brand}</b><br>Phân lớp: %{y}<br>Giá TB: %{x:,.0f} ₫<extra></extra>`
        });
    });

    let dynamicHeight = Math.max(500, catArr.length * 120); 
    let layoutPrice = {
        height: dynamicHeight, barmode: 'group', bargap: 0.35, bargroupgap: 0.03,  
        margin: { t: 20, l: 160, r: 50, b: 60 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
        font: { family: 'Inter', color: '#0f172a' },
        legend: { orientation: 'h', y: 1.02, x: 0, font: { family: 'Plus Jakarta Sans', size: 13, weight: 700 } },
        xaxis: { showgrid: true, gridcolor: '#e2e8f0', zeroline: true, zerolinecolor: '#cbd5e1', tickformat: ',.0f' },
        yaxis: { showgrid: false, tickfont: { family: 'Plus Jakarta Sans', size: 12, weight: 600 } }
    };
    
    let chartPriceEl = document.getElementById('chart-price-compare');
    if (chartPriceEl) {
        Plotly.react(chartPriceEl, traces, layoutPrice, {responsive: true, displayModeBar: false});
    }
}

function renderTop10() {
    let cache = window.cachedPrecomputedData;
    if (!cache) return;

    let storeArr = Object.keys(cache.storeMap).map(store => {
        let dt = cache.storeMap[store];
        let pct = dt.rev > 0 ? (dt.shrink / dt.rev) * 100 : (dt.shrink > 0 ? 100 : 0);
        let shrinkRevPct = dt.shrinkRev > 0 ? (dt.shrink / dt.shrinkRev) * 100 : (dt.shrink > 0 ? 100 : 0);
        let avgPrice = dt.qty > 0 ? (dt.rev / dt.qty) : 0;
        
        return { 
            store: store, prov: dt.prov, qty: dt.qty, rev: dt.rev, shrink: dt.shrink, 
            salesVal: dt.salesVal, discount: dt.discount, avgPrice: avgPrice, 
            pct: pct, shrinkRev: dt.shrinkRev, shrinkRevPct: shrinkRevPct
        };
    });

    let sortKey = document.getElementById('sel-top10-sort') ? document.getElementById('sel-top10-sort').value : 'shrink';
    storeArr.sort((a, b) => b[sortKey] - a[sortKey]);
    
    let tbody = document.getElementById('top10-tbody');
    if(!tbody) return;
    
    if (storeArr.length === 0) {
        tbody.innerHTML = '<tr><td colspan="12" class="text-center" style="padding:40px; color:#94a3b8;"><i class="fa-solid fa-face-smile-wink fa-2x"></i><br><br>Tuyệt vời! Không có dữ liệu hỏng hủy.</td></tr>';
        return;
    }

    let html = '';
    storeArr.forEach((item, index) => {
        let badgeClass = item.pct > 5 ? 'badge-danger' : 'badge-success';
        let badgeHhClass = item.shrinkRevPct > 5 ? 'badge-danger' : 'badge-success';
        let isTop10 = index < 10 && item[sortKey] > 0;
        
        let rowClass = '';
        if (isTop10) {
            rowClass = sortKey === 'salesVal' ? 'class="highlight-top10-success"' : 'class="highlight-top10"';
        }
        
        let rankStyle = isTop10 
            ? (sortKey === 'salesVal' ? 'color:#16a34a; font-weight:900; font-size:16px;' : 'color:#ef4444; font-weight:900; font-size:16px;') 
            : 'color:#94a3b8; font-weight:700;';
            
        let storeStyle = isTop10 
            ? (sortKey === 'salesVal' ? 'color:#14532d; font-weight:700;' : 'color:#7f1d1d; font-weight:700;') 
            : 'font-weight:600;';

        html += `
            <tr ${rowClass}>
                <td class="text-center"><span style="${rankStyle}">#${index + 1}</span></td>
                <td><i class="fa-solid fa-location-dot" style="color:#cbd5e1; margin-right:8px;"></i> ${item.prov}</td>
                <td style="${storeStyle}">${item.store}</td>
                <td class="text-right" style="color:#4f46e5; font-weight:600;">${formatMoneyMillions(item.salesVal)}</td>
                <td class="text-right" style="color:#c026d3; font-weight:600;">${formatMoneyMillions(item.discount)}</td>
                <td class="text-right" style="color:var(--text-muted); font-weight:600;">${formatMoneyMillions(item.rev)}</td>
                <td class="text-right" style="color:#d97706; font-weight:600;">${formatKG(item.qty)}</td>
                <td class="text-right" style="color:#b45309; font-weight:600;">${formatMoney(item.avgPrice)}</td>
                <td class="text-right" style="color:var(--alert-red); font-weight:700;">${formatMoneyMillions(item.shrink)}</td>
                <td class="text-right" style="color:#d946ef; font-weight:700;">${formatMoneyMillions(item.shrinkRev)}</td>
                <td class="text-center"><span class="badge ${badgeHhClass}">${item.shrinkRevPct.toFixed(1)}%</span></td>
                <td class="text-center"><span class="badge ${badgeClass}">${item.pct.toFixed(1)}%</span></td>
            </tr>`;
    });
    tbody.innerHTML = html;
}

// =========================================================================
// HỆ THỐNG LAZY-LOAD ENGINE CHO BẢNG PIVOT (CHỐNG TREO TRÌNH DUYỆT)
// =========================================================================
window.pivotNodes = { geo: {}, prod: {} };

function generatePivotHTML(nodes, parentId, treeType) {
    let html = '';
    
    // Lấy node Gốc (Tổng toàn quốc) của bảng hiện tại để làm mẫu số 100% tính tỷ trọng
    let rootNode = window.pivotNodes[treeType][treeType + '-root'];
    let totalRootSalesVal = (rootNode && rootNode.m.salesVal > 0) ? rootNode.m.salesVal : 0;

    nodes.forEach(node => {
        let hasChildren = Object.keys(node.children).length > 0;
        let totalOp = Object.values(node.opMap).reduce((a,b)=>a+b, 0);

        let consumerPrice = node.m.qty > 0 ? (node.m.salesVal + node.m.discount) / node.m.qty : 0;
        let avgSaleDay = totalOp > 0 ? node.m.qty / totalOp : 0;
        let shrinkPct = node.m.rev > 0 ? (node.m.shrink / node.m.rev) * 100 : (node.m.shrink > 0 ? 100 : 0);
        let shrinkRevPct = node.m.shrinkRev > 0 ? (node.m.shrink / node.m.shrinkRev) * 100 : (node.m.shrink > 0 ? 100 : 0); 
        
        // TÍNH TOÁN TỶ TRỌNG ĐÓNG GÓP SALES VALUE
        let pctSalesVal = totalRootSalesVal > 0 ? (node.m.salesVal / totalRootSalesVal) * 100 : 0;
        
        let toggleIcon = hasChildren 
            ? `<i class="fa-solid fa-square-plus tree-btn" onclick="toggleLazyTree('${treeType}', '${node.id}', this)"></i>` 
            : `<i class="fa-solid fa-circle tree-leaf"></i>`;

        let nameStyle = `margin-left: ${node.level * 22}px;`; 
        
        let fw = node.level === 0 ? 'font-weight: 800; color: var(--brand-primary);' :
                 node.level === 1 ? 'font-weight: 800; color: var(--text-main);' :
                 node.level === 2 ? 'font-weight: 700; color: #0f766e;' :
                 node.level === 3 ? 'font-weight: 700; color: #0369a1;' :
                 node.level === 4 ? 'font-weight: 600; color: #6d28d9;' :
                 node.level === 5 ? 'font-weight: 600; color: #b45309;' :
                 node.level === 6 ? 'font-weight: 600; color: #be123c;' :
                 'font-weight: 500; color: var(--text-muted);';

        html += `<tr data-id="${node.id}" data-parent="${parentId}" data-path="${node.path}" data-loaded="false" class="tree-level-${node.level}">
            <td style="text-align:left; border-right: 1px dashed #e2e8f0;">
                <div style="display:flex; align-items:center; ${nameStyle} ${fw}">
                    <span style="width:24px; text-align:center; margin-right:8px; flex-shrink:0;">${toggleIcon}</span>
                    ${node.name}
                </div>
            </td>
            <td class="text-right" style="color:var(--accent-sales); font-weight:600;">${formatMoneyMillions(node.m.salesVal)}</td>
            
            <td class="text-center" style="color:var(--accent-sales); font-weight:700; font-size: 12px; background: rgba(37, 99, 235, 0.04); border-left: 1px solid rgba(37, 99, 235, 0.1); border-right: 1px solid rgba(37, 99, 235, 0.1);">${pctSalesVal.toFixed(2)}%</td>
            
            <td class="text-right" style="color:var(--accent-discount);">${formatMoneyMillions(node.m.discount)}</td>
            <td class="text-right" style="color:var(--accent-price); font-family: 'Plus Jakarta Sans'; font-weight: 700;">${new Intl.NumberFormat('vi-VN').format(Math.round(consumerPrice))} ₫/kg</td>
            <td class="text-right" style="color:var(--accent-avg); font-weight: 600;">${formatKG(avgSaleDay)}</td>
            <td class="text-right" style="font-weight:800; color:var(--text-main); font-family: 'Plus Jakarta Sans';">${formatMoneyMillions(node.m.rev)}</td>
            <td class="text-right" style="color:var(--accent-qty); font-weight:700;">${formatKG(node.m.qty)}</td>
            <td class="text-right" style="color:var(--alert-red); font-weight: 600;">${formatMoneyMillions(node.m.shrink)}</td>
            <td class="text-right" style="color:#d946ef; font-weight: 600;">${formatMoneyMillions(node.m.shrinkRev)}</td>
            <td class="text-center"><span class="badge ${shrinkRevPct > 5 ? 'badge-danger' : 'badge-success'}">${shrinkRevPct.toFixed(1)}%</span></td>
            <td class="text-center"><span class="badge ${shrinkPct > 5 ? 'badge-danger' : 'badge-success'}">${shrinkPct.toFixed(1)}%</span></td>
        </tr>`;
    });
    return html;
}

window.toggleLazyTree = function(treeType, nodeId, iconEl) {
    let tr = iconEl.closest('tr');
    let isExpanded = iconEl.classList.contains('fa-square-minus');
    let isLoaded = tr.getAttribute('data-loaded') === 'true';

    if (isExpanded) {
        iconEl.classList.remove('fa-square-minus');
        iconEl.classList.add('fa-square-plus');
        
        let path = tr.getAttribute('data-path');
        let tbody = tr.parentNode;
        let descendants = tbody.querySelectorAll(`tr[data-path^="${path}/"]`);
        descendants.forEach(row => {
            row.style.display = 'none';
            let childIcon = row.querySelector('.tree-btn');
            if (childIcon && childIcon.classList.contains('fa-square-minus')) {
                childIcon.classList.remove('fa-square-minus');
                childIcon.classList.add('fa-square-plus');
            }
        });
    } else {
        iconEl.classList.remove('fa-square-plus');
        iconEl.classList.add('fa-square-minus');
        
        if (!isLoaded) {
            let parentNode = window.pivotNodes[treeType][nodeId];
            if (parentNode && parentNode.children) {
                let sortedKeys = Object.keys(parentNode.children).sort((a,b) => parentNode.children[b].m.rev - parentNode.children[a].m.rev);
                let childrenNodes = sortedKeys.map(k => parentNode.children[k]);
                
                let htmlString = generatePivotHTML(childrenNodes, nodeId, treeType);
                tr.insertAdjacentHTML('afterend', htmlString); 
                tr.setAttribute('data-loaded', 'true');
            }
        } else {
            let tbody = tr.parentNode;
            let children = tbody.querySelectorAll(`tr[data-parent="${nodeId}"]`);
            children.forEach(row => {
                row.style.display = '';
            });
        }
    }
};

window.renderGeoPivotTable = function() {
    let cache = window.cachedPrecomputedData;
    if (!cache) return;

    let currentGeoKey = document.getElementById('sel-pivot-geo') ? document.getElementById('sel-pivot-geo').value : 'MCH4 - SubCategory';
    if (cache.geoDynamicKey !== currentGeoKey) {
        updateDashboard(); return;
    }
    
    let tbody = document.getElementById('pivot-geo-tbody');
    if (!tbody) return;
    
    tbody.innerHTML = generatePivotHTML([cache.geoRoot], 'none', 'geo');
    let rootTr = tbody.querySelector(`tr[data-id="${cache.geoRootId}"]`);
    if(rootTr) {
        let rootIcon = rootTr.querySelector('.tree-btn');
        if(rootIcon) toggleLazyTree('geo', cache.geoRootId, rootIcon);
    }
};

window.renderProdPivotTable = function() {
    let cache = window.cachedPrecomputedData;
    if (!cache) return;

    let currentProdKey = document.getElementById('sel-pivot-prod') ? document.getElementById('sel-pivot-prod').value : 'ALL';
    if (cache.prodDynamicKey !== currentProdKey) {
        updateDashboard(); return;
    }
    
    let tbody = document.getElementById('pivot-prod-tbody');
    if (!tbody) return;
    
    tbody.innerHTML = generatePivotHTML([cache.prodRoot], 'none', 'prod');
    let rootTr = tbody.querySelector(`tr[data-id="${cache.prodRootId}"]`);
    if(rootTr) {
        let rootIcon = rootTr.querySelector('.tree-btn');
        if(rootIcon) toggleLazyTree('prod', cache.prodRootId, rootIcon);
    }
};

window.resetFilters = function() {
    dropdownConfig.forEach(cfg => {
        window.filterSelections[cfg.id] = ['ALL'];
    });

    populatePremiumDropdown('sel-province', getUniqueValuesFast(globalData, 'Tên tỉnh'));
    populatePremiumDropdown('sel-store', getUniqueValuesFast(globalData, 'Store'));
    populatePremiumDropdown('sel-store-code', getUniqueValuesFast(globalData, 'Code')); // Dòng mới

    dropdownConfig.forEach(cfg => {
        // Loại trừ thêm sel-store-code khỏi vòng lặp chung
        if (cfg.id !== 'sel-province' && cfg.id !== 'sel-store' && cfg.id !== 'sel-store-code') {
            populatePremiumDropdown(cfg.id, getUniqueValuesFast(globalData, cfg.key));
        }
    });

    currentData = [...globalData];
    updateDashboard();
};

window.exportToCSV = function() {
    if (!currentData || currentData.length === 0) {
        alert("Hiện không có dữ liệu nào để xuất!");
        return;
    }
    const headers = Object.keys(currentData[0]);
    const escapeCSV = (val) => {
        if (val === null || val === undefined) return '""';
        let str = String(val);
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            str = '"' + str.replace(/"/g, '""') + '"';
        }
        return str;
    };
    let csvContent = headers.join(",") + "\n";
    currentData.forEach(row => {
        let rowData = headers.map(header => escapeCSV(row[header]));
        csvContent += rowData.join(",") + "\n";
    });
    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Biovegi_Data_${new Date().toISOString().slice(0,10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};