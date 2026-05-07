// ─────────────────────────────────────────────────────────────────────────────
// JellyMerge Level Editor  —  js/editor.js
// ─────────────────────────────────────────────────────────────────────────────

var GRID_W = 8;
var GRID_H = 8;

var COLOR_HEX = {
    G: '#64dd17',
    B: '#2962ff',
    R: '#ff1744',
    P: '#d500f9',
    Y: '#ffea00'
};
var WALL_COLOR  = '#4E42AE';
var EMPTY_COLOR = '#1a1854';

// ─── State ──────────────────────────────────────────────────────────────────
var grid        = [];   // grid[y][x] = string value  ('.' | 'W' | 'G' | 'G2' …)
var currentTool = 'G';  // currently selected color/wall/empty tool
var currentIce  = 0;    // 0 = no ice, 1–3 = ice health
var isPainting  = false;

// ─── Initialise grid ────────────────────────────────────────────────────────
function initGrid() {
    grid = [];
    for (var y = 0; y < GRID_H; y++) {
        grid.push([]);
        for (var x = 0; x < GRID_W; x++) {
            grid[y].push('.');
        }
    }
}

// ─── Build UI ───────────────────────────────────────────────────────────────
function buildUI() {
    _buildPalette();
    _buildGrid();
    _bindActions();
}

// ─── Palette ────────────────────────────────────────────────────────────────
function _buildPalette() {
    var palette = document.getElementById('palette');
    palette.innerHTML = '';

    // Zemin: Boş + Duvar
    palette.appendChild(_paletteSection('Zemin', [
        _toolBtn('.', 'Boş',  EMPTY_COLOR, true),
        _toolBtn('W', 'Duvar', WALL_COLOR, false)
    ]));

    // Renkler
    palette.appendChild(_paletteSection('Bloklar',
        Object.keys(COLOR_HEX).map(function(k) {
            return _toolBtn(k, k, COLOR_HEX[k], false);
        })
    ));

    // Buz sağlığı
    palette.appendChild(_paletteSection('Buz Sağlığı',
        [0, 1, 2, 3].map(function(n) {
            var btn = document.createElement('div');
            btn.className = 'ice-btn' + (n === 0 ? ' active' : '');
            btn.dataset.ice = n;
            btn.title = n === 0 ? 'Buz yok' : 'Buz sağlığı: ' + n;
            btn.innerText = n === 0 ? '∅' : '❄' + n;
            btn.addEventListener('click', function() {
                currentIce = parseInt(this.dataset.ice);
                document.querySelectorAll('.ice-btn').forEach(function(b) { b.classList.remove('active'); });
                this.classList.add('active');
            });
            return btn;
        })
    ));

    _setActiveTool(currentTool);
}

function _paletteSection(title, btnEls) {
    var section = document.createElement('div');
    section.className = 'palette-section';

    var label = document.createElement('div');
    label.className = 'palette-label';
    label.innerText = title;
    section.appendChild(label);

    var row = document.createElement('div');
    row.className = 'palette-row';
    btnEls.forEach(function(b) { row.appendChild(b); });
    section.appendChild(row);
    return section;
}

function _toolBtn(tool, label, bg, isDark) {
    var btn = document.createElement('div');
    btn.className = 'tool-btn';
    btn.dataset.tool = tool;
    btn.title = label;
    btn.style.background = bg;
    btn.style.color = isDark ? '#94a3b8' : (tool === 'Y' ? '#000' : '#fff');
    btn.innerText = tool === '.' ? '·' : tool;
    btn.addEventListener('click', function() {
        currentTool = this.dataset.tool;
        _setActiveTool(currentTool);
    });
    return btn;
}

function _setActiveTool(tool) {
    document.querySelectorAll('.tool-btn').forEach(function(b) {
        b.classList.toggle('active', b.dataset.tool === tool);
    });
}

// ─── Grid render ────────────────────────────────────────────────────────────
function _buildGrid() {
    var cellSize = Math.max(28, Math.min(56, Math.floor(440 / Math.max(GRID_W, GRID_H))));
    var container = document.getElementById('grid-container');
    container.innerHTML = '';
    container.style.gridTemplateColumns = 'repeat(' + GRID_W + ', ' + cellSize + 'px)';
    container.style.gridTemplateRows    = 'repeat(' + GRID_H + ', ' + cellSize + 'px)';

    for (var y = 0; y < GRID_H; y++) {
        for (var x = 0; x < GRID_W; x++) {
            var cell = document.createElement('div');
            cell.className = 'grid-cell';
            cell.dataset.x = x;
            cell.dataset.y = y;
            cell.style.width  = cellSize + 'px';
            cell.style.height = cellSize + 'px';
            _applyCell(cell, grid[y][x]);

            // Closure to capture x, y
            (function(cx, cy) {
                cell.addEventListener('mousedown', function(e) {
                    e.preventDefault();
                    isPainting = true;
                    _paintCell(cx, cy);
                });
                cell.addEventListener('mouseenter', function() {
                    if (isPainting) _paintCell(cx, cy);
                });
                // Show coordinates in footer
                cell.addEventListener('mouseenter', function() {
                    document.getElementById('grid-coords').innerText =
                        'Kolon ' + (cx + 1) + ', Satır ' + (cy + 1);
                });
                cell.addEventListener('mouseleave', function() {
                    document.getElementById('grid-coords').innerText =
                        'Hücreye tıkla veya sürükle ile boya';
                });
            })(x, y);

            container.appendChild(cell);
        }
    }
    _updateColorStats();
}

function _paintCell(x, y) {
    var val;
    if (currentTool === '.' || currentTool === 'W') {
        val = currentTool;
    } else {
        val = currentIce > 0 ? (currentTool + currentIce) : currentTool;
    }
    grid[y][x] = val;
    var cells = document.querySelectorAll('.grid-cell');
    _applyCell(cells[y * GRID_W + x], val);
    _updateColorStats();
}

// ─── Renk istatistikleri ────────────────────────────────────────────────────
function _updateColorStats() {
    var counts = { G: 0, B: 0, R: 0, P: 0, Y: 0 };
    for (var y = 0; y < GRID_H; y++) {
        for (var x = 0; x < GRID_W; x++) {
            var val = grid[y][x];
            if (!val || val === '.' || val === 'W') continue;
            var base = val;
            if (/\d$/.test(base)) base = base.slice(0, -1);
            if (base.length === 4) {
                // Count each quadrant separately
                base.split('').forEach(function(c) {
                    if (counts.hasOwnProperty(c)) counts[c]++;
                });
            } else if (base.length === 1 && counts.hasOwnProperty(base)) {
                counts[base] += 4; // mono cube = 4 quads of same color
            }
        }
    }

    var list = document.getElementById('stats-list');
    list.innerHTML = '';
    var anyPlaced = false;

    var colorNames = { G: 'Yeşil', B: 'Mavi', R: 'Kırmızı', P: 'Mor', Y: 'Sarı' };
    Object.keys(counts).forEach(function(c) {
        var count = counts[c];
        if (count === 0) return;
        anyPlaced = true;

        var row = document.createElement('div');
        row.className = 'stat-row';
        row.title = colorNames[c];

        var dot = document.createElement('div');
        dot.className = 'stat-dot';
        dot.style.background = COLOR_HEX[c];
        row.appendChild(dot);

        var cnt = document.createElement('span');
        cnt.className = 'stat-count';
        cnt.innerText = count;
        row.appendChild(cnt);

        var badge = document.createElement('span');
        badge.className = 'stat-badge';
        if (count % 2 === 0) {
            badge.classList.add('ok');
            badge.innerText = '✓ çift';
        } else {
            badge.classList.add('extra');
            badge.innerText = 'tek!';
        }
        row.appendChild(badge);
        list.appendChild(row);
    });

    if (!anyPlaced) {
        list.innerHTML = '<div id="stats-empty" style="color:#4b5563;font-size:11px;">Henüz blok yok</div>';
    }
}

function _applyCell(cell, val) {
    // Clear
    cell.innerHTML = '';
    cell.style.cssText = [
        'background:' + EMPTY_COLOR,
        'border-color:transparent',
        'padding:',
        'box-sizing:',
        'width:' + cell.style.width,
        'height:' + cell.style.height,
        'position:relative',
        'display:flex',
        'align-items:center',
        'justify-content:center',
        'cursor:pointer',
        'user-select:none',
        'font-size:11px',
        'font-weight:bold',
        'color:#fff',
        'border:1px solid transparent',
        'border-radius:3px',
        'overflow:hidden'
    ].join(';');

    if (!val || val === '.') return;

    if (val === 'W') {
        cell.style.background = WALL_COLOR;
        cell.style.color = '#c7d2fe';
        cell.style.borderColor = '#6366f1';
        cell.innerText = 'W';
        return;
    }

    // Parse base token and ice health
    var base = val;
    var iceNum = 0;
    if (/\d$/.test(base) && base.length > 1) {
        iceNum = parseInt(base[base.length - 1]);
        base   = base.slice(0, -1);
    }

    // Expand single char to [c,c,c,c]
    var quadColors = (base.length === 4) ? base.split('') : [base, base, base, base];
    var cx = parseInt(cell.dataset.x);
    var cy = parseInt(cell.dataset.y);

    // ── 2×2 corner buttons ──────────────────────────────────────────────────
    cell.style.background  = '#0c0b2e';
    cell.style.borderColor = 'rgba(255,255,255,0.18)';
    cell.style.padding     = '2px';
    cell.style.boxSizing   = 'border-box';
    cell.style.alignItems  = 'stretch';
    cell.style.justifyContent = 'stretch';

    var quadGrid = document.createElement('div');
    quadGrid.className = 'quad-grid';
    quadGrid.style.cssText = [
        'display:grid',
        'grid-template-columns:1fr 1fr',
        'grid-template-rows:1fr 1fr',
        'gap:1px',
        'width:100%',
        'height:100%'
    ].join(';');

    // Labels: TL TR / BL BR
    var LABELS = ['TL', 'TR', 'BL', 'BR'];

    quadColors.forEach(function(c, i) {
        var hex = COLOR_HEX[c] || '#2a2870';
        var btn = document.createElement('div');
        btn.className = 'quad-corner-btn';
        btn.title = LABELS[i] + ' — seçili rengi ata';
        btn.style.cssText = [
            'background:' + hex,
            'border-radius:2px',
            'cursor:pointer',
            'display:flex',
            'align-items:center',
            'justify-content:center',
            'font-size:8px',
            'font-weight:bold',
            'line-height:1',
            'color:' + (c === 'Y' ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.6)'),
            'transition:filter 0.08s,outline 0.08s',
            'outline:1px solid transparent'
        ].join(';');
        btn.innerText = c;

        btn.addEventListener('mouseenter', function() {
            this.style.filter  = 'brightness(1.4)';
            this.style.outline = '1px solid rgba(255,255,255,0.6)';
        });
        btn.addEventListener('mouseleave', function() {
            this.style.filter  = '';
            this.style.outline = '1px solid transparent';
        });

        btn.addEventListener('mousedown', function(e) {
            e.stopPropagation();
            e.preventDefault();
            // Only color tools can be assigned to a corner
            if (currentTool === '.' || currentTool === 'W') return;

            quadColors[i] = currentTool;

            var allSame = quadColors.every(function(qc) { return qc === quadColors[0]; });
            var token   = allSame ? quadColors[0] : quadColors.join('');
            grid[cy][cx] = iceNum > 0 ? (token + iceNum) : token;

            // Re-render this cell only
            _applyCell(cell, grid[cy][cx]);
            _updateColorStats();
        });

        quadGrid.appendChild(btn);
    });

    cell.appendChild(quadGrid);

    // Ice overlay on top
    if (iceNum > 0) {
        var ice = document.createElement('span');
        ice.className = 'ice-overlay';
        ice.innerText = '❄' + iceNum;
        ice.style.cssText = [
            'position:absolute',
            'bottom:2px',
            'right:3px',
            'font-size:9px',
            'color:#cffafe',
            'text-shadow:0 0 6px #0ea5e9',
            'pointer-events:none',
            'z-index:2'
        ].join(';');
        cell.appendChild(ice);
    }
}

// ─── Grid ↔ Strings ─────────────────────────────────────────────────────────
function _gridToStrings() {
    return grid.map(function(row) { return row.join(' '); });
}

function _stringsToGrid(strings) {
    return strings.map(function(s) { return s.split(' '); });
}

// ─── Actions ────────────────────────────────────────────────────────────────
function _bindActions() {
    document.getElementById('btn-save').addEventListener('click', _saveLevel);
    document.getElementById('btn-load').addEventListener('click', _loadLevelFile);
    document.getElementById('btn-resize').addEventListener('click', _applyGridSize);
    document.getElementById('btn-shapetest').addEventListener('click', _openShapeTest);
    document.getElementById('btn-clear').addEventListener('click', function() {
        if (confirm('Izgarayı temizlemek istediğine emin misin?')) {
            initGrid();
            _buildGrid();
        }
    });
}

function _applyGridSize() {
    var newW = Math.max(2, Math.min(24, parseInt(document.getElementById('grid-cols').value) || 8));
    var newH = Math.max(2, Math.min(24, parseInt(document.getElementById('grid-rows').value) || 8));
    // Clamp inputs to valid range
    document.getElementById('grid-cols').value = newW;
    document.getElementById('grid-rows').value = newH;
    if (newW === GRID_W && newH === GRID_H) return;
    // Preserve existing cell values — trim or expand with empty cells
    var newGrid = [];
    for (var y = 0; y < newH; y++) {
        var row = [];
        for (var x = 0; x < newW; x++) {
            row.push((grid[y] && grid[y][x] !== undefined) ? grid[y][x] : '.');
        }
        newGrid.push(row);
    }
    GRID_W = newW;
    GRID_H = newH;
    grid = newGrid;
    _buildGrid();
}

async function _saveLevel() {
    var name    = document.getElementById('level-name').value.trim() || 'Özel Level';
    var time    = parseInt(document.getElementById('level-time').value) || 60;
    var levelData = { name: name, time: time, grid: _gridToStrings() };
    var json    = JSON.stringify(levelData, null, 2);
    var safe    = name.replace(/[<>:"/\\|?*]/g, '').replace(/\s+/g, '_') || 'level';
    var filename = safe + '.json';

    if (window.showSaveFilePicker) {
        try {
            var handle = await window.showSaveFilePicker({
                suggestedName: filename,
                types: [{ description: 'JSON Level Dosyası', accept: { 'application/json': ['.json'] } }]
            });
            var writable = await handle.createWritable();
            await writable.write(json);
            await writable.close();
            _notify('Level kaydedildi! ✓');
        } catch (e) { /* kullanıcı iptal etti */ }
    } else {
        // Fallback: <a download>
        var blob = new Blob([json], { type: 'application/json' });
        var url  = URL.createObjectURL(blob);
        var a    = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        _notify('Level indirildi! ✓');
    }
}

async function _loadLevelFile() {
    if (window.showOpenFilePicker) {
        try {
            var handles = await window.showOpenFilePicker({
                types: [{ description: 'JSON Level Dosyası', accept: { 'application/json': ['.json'] } }]
            });
            var file = await handles[0].getFile();
            var text = await file.text();
            _applyJSON(text, file.name);
        } catch (e) { /* kullanıcı iptal etti */ }
    } else {
        var input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.addEventListener('change', async function(e) {
            var f = e.target.files[0];
            if (!f) return;
            var text = await f.text();
            _applyJSON(text, f.name);
        });
        input.click();
    }
}

function _applyJSON(text, filename) {
    try {
        var data = JSON.parse(text);
        if (!Array.isArray(data.grid) || !data.time) throw new Error('Eksik alanlar');
        document.getElementById('level-name').value = data.name || filename.replace('.json', '');
        document.getElementById('level-time').value = data.time;
        grid = _stringsToGrid(data.grid);
        GRID_H = grid.length;
        GRID_W = grid[0] ? grid[0].length : 8;
        document.getElementById('grid-cols').value = GRID_W;
        document.getElementById('grid-rows').value = GRID_H;
        _buildGrid();
        _notify('Level yüklendi! ✓');
    } catch (e) {
        _notify('Geçersiz dosya! ✗', true);
    }
}

// ─── Notification toast ─────────────────────────────────────────────────────
function _notify(msg, isError) {
    var el = document.getElementById('notification');
    el.innerText = msg;
    el.style.background = isError ? '#dc2626' : '#16a34a';
    el.style.opacity    = '1';
    el.style.transform  = 'translateX(-50%) translateY(0)';
    clearTimeout(el._timer);
    el._timer = setTimeout(function() {
        el.style.opacity   = '0';
        el.style.transform = 'translateX(-50%) translateY(20px)';
    }, 2500);
}

// ─── Keyboard shortcuts ─────────────────────────────────────────────────────
document.addEventListener('keydown', function(e) {
    // Don't fire while typing in inputs
    if (e.target.tagName === 'INPUT') return;
    var map = { '1': 'W', '2': '.', '3': 'G', '4': 'B', '5': 'R', '6': 'P', '7': 'Y' };
    if (map[e.key]) {
        currentTool = map[e.key];
        _setActiveTool(currentTool);
    }
    if (e.key === 'Escape') {
        var stm = document.getElementById('shapetest-modal');
        if (stm && stm.style.display !== 'none') { _closeShapeTest(); return; }
        currentTool = '.';
        _setActiveTool('.');
    }
});

document.addEventListener('mouseup', function() { isPainting = false; });

// ─── ShapeTest Popup ─────────────────────────────────────────────────────────

function _openShapeTest() {
    document.getElementById('shapetest-modal').style.display = 'flex';
    _buildShapeTestGrid();
}

function _closeShapeTest() {
    document.getElementById('shapetest-modal').style.display = 'none';
}

function _buildShapeTestGrid() {
    var container = document.getElementById('shapetest-grid');
    container.innerHTML = '';
    var cellSize = Math.max(22, Math.min(52, Math.floor(560 / Math.max(GRID_W, GRID_H))));
    container.style.gridTemplateColumns = 'repeat(' + GRID_W + ', ' + cellSize + 'px)';
    container.style.gridTemplateRows    = 'repeat(' + GRID_H + ', ' + cellSize + 'px)';

    for (var y = 0; y < GRID_H; y++) {
        for (var x = 0; x < GRID_W; x++) {
            var cell = document.createElement('div');
            cell.className = 'st-cell' + (grid[y][x] === 'W' ? ' st-wall' : '');
            cell.style.width  = cellSize + 'px';
            cell.style.height = cellSize + 'px';
            (function(cx, cy) {
                cell.addEventListener('mouseenter', function() {
                    if (grid[cy][cx] !== 'W') _showSlideReach(cx, cy);
                });
            })(x, y);
            container.appendChild(cell);
        }
    }

    container.addEventListener('mouseleave', function() {
        _clearSTHighlights();
        document.getElementById('st-info').innerText = 'Bir hücrenin üzerine gel';
    });
}

function _clearSTHighlights() {
    document.querySelectorAll('#shapetest-grid .st-cell').forEach(function(c) {
        c.classList.remove('st-selected', 'st-dest', 'st-path');
        c.innerText = '';
    });
}

function _showSlideReach(startX, startY) {
    _clearSTHighlights();
    var cells = document.querySelectorAll('#shapetest-grid .st-cell');
    cells[startY * GRID_W + startX].classList.add('st-selected');

    var result   = _computeSlideReach(startX, startY);
    var destKeys = Object.keys(result.destinations);
    var pathKeys = Object.keys(result.paths);

    // Geçiş yolu hücreleri — blobun üstünden geçtiği ama durmadığı hücreler
    pathKeys.forEach(function(key) {
        var p = key.split(',');
        var c = cells[parseInt(p[1]) * GRID_W + parseInt(p[0])];
        if (c) { c.classList.add('st-path'); c.innerText = '•'; }
    });

    // Varış noktaları — blob kayarken durduğu hücreler
    destKeys.forEach(function(key) {
        var p = key.split(',');
        var c = cells[parseInt(p[1]) * GRID_W + parseInt(p[0])];
        if (c) { c.classList.remove('st-path'); c.classList.add('st-dest'); c.innerText = ''; }
    });

    // İstatistik
    var emptyTotal = 0;
    for (var y = 0; y < GRID_H; y++)
        for (var x = 0; x < GRID_W; x++)
            if (grid[y][x] !== 'W') emptyTotal++;
    emptyTotal--; // seçili hücreyi çıkar

    var infoEl = document.getElementById('st-info');
    if (destKeys.length >= emptyTotal) {
        infoEl.innerHTML = '<span style="color:#4ade80;">✓ ' + destKeys.length + ' / ' + emptyTotal + ' hücreye ulaşılabilir — tam erişim</span>';
    } else {
        infoEl.innerHTML = '<span style="color:#f87171;">⚠ ' + destKeys.length + ' / ' + emptyTotal + ' hücreye ulaşılabilir &mdash; ' + (emptyTotal - destKeys.length) + ' hücre erişilemiyor</span>';
    }
}

function _computeSlideReach(startX, startY) {
    function isWall(x, y) {
        if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return true;
        return grid[y][x] === 'W';
    }

    var DIRS     = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    var destinations = {};
    var paths        = {};
    var visited      = {};
    var startKey     = startX + ',' + startY;

    visited[startKey] = true;
    var queue = [[startX, startY]], head = 0;

    while (head < queue.length) {
        var from = queue[head++];
        var fx = from[0], fy = from[1];

        for (var d = 0; d < 4; d++) {
            var dx = DIRS[d][0], dy = DIRS[d][1];
            var nx = fx, ny = fy;

            // Duvara çarpana kadar kay; geçilen her hücreyi path olarak işaretle
            while (!isWall(nx + dx, ny + dy)) {
                nx += dx; ny += dy;
                var k = nx + ',' + ny;
                if (k !== startKey) paths[k] = true;
            }

            var destKey = nx + ',' + ny;
            if (destKey !== (fx + ',' + fy)) {
                destinations[destKey] = true;
                if (!visited[destKey]) {
                    visited[destKey] = true;
                    queue.push([nx, ny]);
                }
            }
        }
    }

    // Varış noktaları path listesinden üstün gelir (varış > geçiş)
    Object.keys(destinations).forEach(function(k) { delete paths[k]; });
    delete paths[startKey];
    delete destinations[startKey];

    return { destinations: destinations, paths: paths };
}

// ─── Boot ────────────────────────────────────────────────────────────────────
initGrid();
buildUI();
