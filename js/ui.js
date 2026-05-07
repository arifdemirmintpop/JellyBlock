var timerInterval = null;
var timeLeft      = 0;
var _onTimerEnd   = null;
var _isMovingRef  = null;

function setupUI({ onLevelSelect, onCustomLevelSelect, isMovingFn }) {
    _isMovingRef = isMovingFn;

    const list = document.getElementById('level-list');

    // Rastgele level butonu
    const randBtn = document.createElement('button');
    randBtn.className = 'level-btn';
    randBtn.innerHTML = '🎲 Rastgele Level <span class="play-icon">Oyna</span>';
    randBtn.onclick = () => onLevelSelect('random');
    list.appendChild(randBtn);

    // Örnek level
    const sampleBtn = document.createElement('button');
    sampleBtn.className = 'level-btn';
    sampleBtn.innerHTML = '⭐ Özel Level <span class="play-icon">Oyna</span>';
    sampleBtn.onclick = () => onCustomLevelSelect(SAMPLE_LEVEL);
    list.appendChild(sampleBtn);

    // Ayırıcı
    const sep = document.createElement('div');
    sep.style.cssText = 'color:#818cf8;font-size:11px;letter-spacing:1px;text-align:center;margin:10px 0 6px;border-top:1px solid #312e81;padding-top:10px;text-transform:uppercase;';
    sep.innerText = '— Özel Bölümler —';
    list.appendChild(sep);

    const folderBtn = document.createElement('button');
    folderBtn.className = 'level-btn';
    folderBtn.id = 'custom-folder-btn';
    folderBtn.innerHTML = '📂 Klasör Seç <span class="play-icon" style="background:#818cf8">Aç</span>';
    folderBtn.onclick = () => _pickCustomLevelsFolder(list, onCustomLevelSelect);
    list.appendChild(folderBtn);
}

async function _pickCustomLevelsFolder(list, onSelect) {
    if (!window.showDirectoryPicker) {
        alert('Bu özellik sadece Chrome / Edge tarayıcılarda desteklenir.');
        return;
    }
    try {
        const dirHandle = await window.showDirectoryPicker();
        // Önceki özel bölüm butonlarını temizle
        var existing = list.querySelectorAll('[data-custom]');
        existing.forEach(el => el.remove());

        const entries = [];
        for await (const [name, handle] of dirHandle.entries()) {
            if (handle.kind === 'file' && name.endsWith('.json')) entries.push([name, handle]);
        }
        entries.sort((a, b) => a[0].localeCompare(b[0]));

        for (const [name, handle] of entries) {
            const file = await handle.getFile();
            const text = await file.text();
            try {
                const lvl = JSON.parse(text);
                if (!Array.isArray(lvl.grid) || !lvl.time) continue;
                const btn = document.createElement('button');
                btn.className = 'level-btn';
                btn.dataset.custom = '1';
                const label = lvl.name || name.replace('.json', '');
                btn.innerHTML = `${label} <span class="play-icon" style="background:#818cf8">Οyna</span>`;
                btn.onclick = () => onSelect(lvl);
                list.appendChild(btn);
            } catch (e) { /* geçersiz JSON, atla */ }
        }
    } catch (e) { /* kullanıcı iptal etti */ }
}

function startTimer(seconds, onEnd) {
    clearInterval(timerInterval);
    timeLeft    = seconds;
    _onTimerEnd = onEnd;
    _renderTimer();

    timerInterval = setInterval(() => {
        if (!_isMovingRef || !_isMovingRef()) timeLeft--;
        _renderTimer();
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            const el = document.getElementById('timer-indicator');
            el.innerText = 'BİTTİ!';
            el.style.color      = '#ff1744';
            el.style.textShadow = '0 0 15px rgba(255, 23, 68, 0.8)';
            if (_onTimerEnd) _onTimerEnd();
        }
    }, 1000);
}

function stopTimer() {
    clearInterval(timerInterval);
}

function getTimeLeft() {
    return timeLeft;
}

function setLevelIndicator(text) {
    document.getElementById('level-indicator').innerText = text;
}

function _renderTimer() {
    if (timeLeft < 0) return;
    const m  = Math.floor(timeLeft / 60).toString().padStart(2, '0');
    const s  = (timeLeft % 60).toString().padStart(2, '0');
    const el = document.getElementById('timer-indicator');
    el.innerText = `${m}:${s}`;
    if (timeLeft <= 10) {
        el.style.color      = '#ff1744';
        el.style.textShadow = '0 0 15px rgba(255, 23, 68, 0.7)';
    } else {
        el.style.color      = '#ffea00';
        el.style.textShadow = '0 0 10px rgba(255, 234, 0, 0.5)';
    }
}

var _orderColorHex = {
    green: '#64dd17', blue: '#2962ff', red: '#ff1744', purple: '#d500f9', yellow: '#ffea00'
};

function setOrders(orderCounts) {
    var bar = document.getElementById('orders-bar');
    if (!bar) return;
    bar.innerHTML = '';
    Object.keys(orderCounts).forEach(function(color) {
        var badge = document.createElement('div');
        badge.className = 'order-badge';
        badge.id = 'order-badge-' + color;

        var swatch = document.createElement('div');
        swatch.className = 'ob-swatch';
        swatch.style.background = _orderColorHex[color] || '#fff';

        var label = document.createElement('span');
        label.className = 'ob-count';
        label.id = 'order-count-' + color;
        label.innerText = orderCounts[color];

        badge.appendChild(swatch);
        badge.appendChild(label);
        bar.appendChild(badge);
    });
}

function updateOrdersUI(orderCounts) {
    Object.keys(orderCounts).forEach(function(color) {
        var label = document.getElementById('order-count-' + color);
        if (label) label.innerText = Math.max(0, orderCounts[color]);
        var badge = document.getElementById('order-badge-' + color);
        if (badge) {
            if (orderCounts[color] <= 0) badge.classList.add('done');
            else badge.classList.remove('done');
        }
    });
}
