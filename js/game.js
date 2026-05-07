// --- Oyun durumu ---
let currentLevel    = 0;
let _loadedLevelObj = null;
let isMoving        = false;
let walls        = [];
let monsters     = [];
let sceneObjects = [];
let orderCounts   = {};
let initialOrders = {};

// Pointer (sürükleme) durumu
const raycaster = new THREE.Raycaster();
const mouseVec  = new THREE.Vector2();
let selM = null, sX = 0, sY = 0;

// Animasyon yardımcısı
const projV = new THREE.Vector3();

function isGameMoving() { return isMoving; }

function setupGame() {
    setupUI({
        onLevelSelect:       (idx)      => {
            if (idx === 'random') loadCustomLevel(generateRandomLevel());
            else loadLevel(idx);
        },
        onCustomLevelSelect: (levelObj) => loadCustomLevel(levelObj),
        isMovingFn:          isGameMoving
    });

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup',  onPointerUp);
    window.addEventListener('keydown',    onKeyDown);

    loadCustomLevel(generateRandomLevel());
    animate();
}

// ─── Seviye Yükleme ────────────────────────────────────────────────────────

function loadLevel(indexOrObj) {
    var levelObj;
    if (typeof indexOrObj === 'number') {
        currentLevel    = indexOrObj;
        levelObj        = levels[indexOrObj];
    } else {
        currentLevel    = -1;
        levelObj        = indexOrObj;
    }
    _loadedLevelObj = levelObj;

    initAudio();
    isMoving = false;

    sceneObjects.forEach(obj => scene.remove(obj));
    sceneObjects = [];
    clearTrails();
    document.getElementById('eyes-layer').innerHTML = '';
    walls    = [];
    monsters = [];

    const layout = levelObj.grid;
    GRID_H = layout.length;
    GRID_W = layout.length > 0 ? layout[0].split(' ').length : 8;
    updateFloor(GRID_W, GRID_H);
    let idCnt = 1;

    for (let y = 0; y < layout.length; y++) {
        const row = layout[y].split(' ');
        for (let x = 0; x < row.length; x++) {
            const pos  = getPos3D(x, y);
            const char = row[x];

            if (char === 'W') {
                const w = new THREE.Mesh(sharedWallGeo, sharedWallMat);
                w.position.set(pos.x, 0, pos.z);
                w.castShadow    = true;
                w.receiveShadow = true;
                scene.add(w);
                sceneObjects.push(w);
                walls.push({ x, y });
            } else {
                // Parse token: single char = mono-color, 4 chars = multi-color; trailing digit = ice health
                let colorStr = char;
                let iceHealth = 0;
                if (colorStr.length > 1 && /\d$/.test(colorStr)) {
                    iceHealth = parseInt(colorStr[colorStr.length - 1]);
                    colorStr  = colorStr.slice(0, -1);
                }
                const isFrozen = iceHealth > 0;

                let colors = null;
                if (colorStr.length === 1 && charToColor[colorStr]) {
                    const c = charToColor[colorStr];
                    colors = [c, c, c, c];
                } else if (colorStr.length === 4) {
                    const parsed = colorStr.split('').map(ch => charToColor[ch] || null);
                    if (parsed.every(c => c !== null)) colors = parsed;
                }

                if (colors) {
                    const { group, iceMesh } = createCubeMesh(colors, isFrozen);
                    group.position.set(pos.x, -0.88, pos.z);
                    scene.add(group);
                    sceneObjects.push(group);

                    let iceLabel = null;
                    if (isFrozen) {
                        iceLabel = document.createElement('div');
                        iceLabel.className = 'ice-label';
                        iceLabel.innerText = iceHealth;
                        document.getElementById('eyes-layer').appendChild(iceLabel);
                    }

                    monsters.push({
                        id: idCnt++, x, y,
                        colors,
                        mesh: group, iceMesh,
                        exploding: false, scaleState: 1.0, bumpPhase: 'none',
                        frozen:    isFrozen,  iceHealth,  iceLabel,
                        _explosionColor: colors[0]
                    });
                }
            }
        }
    }

    setLevelIndicator(levelObj.name);

    // Parse orders: use levelObj.orders if present, else count segments from grid
    if (levelObj.orders) {
        orderCounts = {};
        Object.keys(levelObj.orders).forEach(function(ch) {
            var colorName = charToColor[ch] || ch;
            orderCounts[colorName] = levelObj.orders[ch];
        });
    } else {
        orderCounts = {};
        monsters.forEach(function(m) {
            m.colors.forEach(function(c) {
                if (c) orderCounts[c] = (orderCounts[c] || 0) + 1;
            });
        });
    }
    initialOrders = Object.assign({}, orderCounts);
    setOrders(orderCounts);

    startTimer(levelObj.time, () => {
        isMoving = true;
        setTimeout(() => loadLevel(currentLevel >= 0 ? currentLevel : _loadedLevelObj), 1500);
    });
}

function loadCustomLevel(levelObj) {
    loadLevel(levelObj);
}

// ─── Rastgele Level Üretici ────────────────────────────────────────────────

function generateRandomLevel() {
    var COLORS  = ['G', 'B', 'R', 'P', 'Y'];
    var SIZE    = 8;
    var g = [];
    for (var y = 0; y < SIZE; y++) {
        g.push([]);
        for (var x = 0; x < SIZE; x++) g[y].push('.');
    }

    // Kenarlara duvar
    for (var x = 0; x < SIZE; x++) { g[0][x] = 'W'; g[SIZE-1][x] = 'W'; }
    for (var y = 1; y < SIZE-1; y++) { g[y][0] = 'W'; g[y][SIZE-1] = 'W'; }

    // Rastgele iç duvarlar (boş hücrelerin ~%12'si)
    var inner = [];
    for (var y = 1; y < SIZE-1; y++)
        for (var x = 1; x < SIZE-1; x++)
            inner.push([x, y]);
    _shuffle(inner);
    var wallCount = Math.floor(inner.length * 0.12);
    for (var i = 0; i < wallCount; i++) g[inner[i][1]][inner[i][0]] = 'W';

    // Kaç renk? 2-4 renk, her renkten 2 adet (eşleşen çift)
    var numColors = 2 + Math.floor(Math.random() * 3);
    var chosen = _shuffle(COLORS.slice()).slice(0, numColors);
    var pool = [];
    chosen.forEach(function(c) { pool.push(c, c); }); // pairs — each cube has one partner
    _shuffle(pool);

    // Boş hücreleri yeniden topla (duvar atandıktan sonra)
    var free = [];
    for (var y = 1; y < SIZE-1; y++)
        for (var x = 1; x < SIZE-1; x++)
            if (g[y][x] === '.') free.push([x, y]);
    _shuffle(free);

    for (var i = 0; i < pool.length && i < free.length; i++) {
        g[free[i][1]][free[i][0]] = pool[i];
    }

    var time = 30 + numColors * 15 + wallCount * 2;
    // Build orders: each chosen color gets 8 segments (2 starting cubes × 4 quads)
    var orders = {};
    chosen.forEach(function(c) { orders[c] = 8; });

    return {
        name: 'Rastgele',
        time: time,
        orders: orders,
        grid: g.map(function(row) { return row.join(' '); })
    };
}

function _shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
}

// ─── Renk Dağıtımı & Çarpışma Iptali ────────────────────────────────────────

// Fills null quadrants by expanding from adjacent occupied ones.
// Adjacent pairs: TL-TR (top row), BL-BR (bottom row), TL-BL (left col), TR-BR (right col).
function redistributeColors(colors) {
    const pairs = [[0, 1], [2, 3], [0, 2], [1, 3]];
    let changed = true;
    while (changed) {
        changed = false;
        for (const [a, b] of pairs) {
            if      (colors[a] !== null && colors[b] === null) { colors[b] = colors[a]; changed = true; }
            else if (colors[b] !== null && colors[a] === null) { colors[a] = colors[b]; changed = true; }
        }
    }
}

// Returns [aIdx, bIdx] touching-face quadrant pairs for a given move direction.
// Indices: 0=TL, 1=TR, 2=BL, 3=BR (viewed from above: TL(-x,-z) TR(+x,-z) BL(-x,+z) BR(+x,+z))
function getCrashPairs(dx, dy) {
    if (dx ===  1) return [[1, 0], [3, 2]]; // A right col [TR,BR] vs B left col  [TL,BL]
    if (dx === -1) return [[0, 1], [2, 3]]; // A left col  [TL,BL] vs B right col [TR,BR]
    if (dy ===  1) return [[2, 0], [3, 1]]; // A bottom row [BL,BR] vs B top row  [TL,TR]
    if (dy === -1) return [[0, 2], [1, 3]]; // A top row   [TL,TR] vs B bottom row [BL,BR]
    return [];
}

function _deductOrders(cancelledColors) {
    var changed = false;
    cancelledColors.forEach(function(c) {
        if (c && orderCounts[c] !== undefined && orderCounts[c] > 0) {
            orderCounts[c]--;
            changed = true;
        }
    });
    if (changed) updateOrdersUI(orderCounts);
}

function _ordersComplete() {
    return Object.keys(orderCounts).length > 0 &&
           Object.values(orderCounts).every(function(v) { return v <= 0; });
}

// ONE round of colour cancellation on the touching face.
// Returns the cancelled colour name + count, or null if nothing matched.
function applyCrashCancellationOnce(cubeA, cubeB, dx, dy) {
    const pairs = getCrashPairs(dx, dy);
    for (const [ai, bi] of pairs) {
        const ca = cubeA.colors[ai], cb = cubeB.colors[bi];
        if (ca !== null && ca === cb) {
            cubeA.colors = cubeA.colors.map(c => (c === ca ? null : c));
            cubeB.colors = cubeB.colors.map(c => (c === ca ? null : c));
            redistributeColors(cubeA.colors);
            redistributeColors(cubeB.colors);
            return { color: ca, countA: cubeA.colors.filter(c => c === null).length, countB: cubeB.colors.filter(c => c === null).length, cancelled: [ca, ca] };
        }
    }
    return null;
}

// ─── Buz Kırma ─────────────────────────────────────────────────────────────

function damageIce() {
    let shattered = false, hit = false;
    monsters.forEach(m => {
        if (!m.frozen) return;
        m.iceHealth--;
        if (m.iceHealth <= 0) {
            m.frozen = false;
            m.mesh.remove(m.iceMesh);
            if (m.iceLabel) m.iceLabel.remove();
            createExplosion(m.mesh.position, 0xa5f3fc);
            shattered = true;
        } else {
            m.iceLabel.innerText = m.iceHealth;
            m.iceMesh.scale.setScalar(1.1);
            setTimeout(() => { if (m.frozen && m.iceMesh) m.iceMesh.scale.setScalar(1.0); }, 150);
            hit = true;
        }
    });
    if (shattered)      setTimeout(() => playSound('iceShatter'), 200);
    else if (hit)       setTimeout(() => playSound('iceCrack'),   200);
}



// ─── Spawn Sistemi ─────────────────────────────────────────────────────────

// Slide-connectivity check: after hypothetically blocking (extraX, extraY),
// can every non-exploding monster still slide-reach every other monster?
function _isSlideReachable(extraX, extraY) {
    function isWallAt(x, y) {
        if (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H) return true;
        if (walls.some(function(w) { return w.x === x && w.y === y; })) return true;
        if (x === extraX && y === extraY) return true;
        return false;
    }
    var cells = monsters.filter(function(m) { return !m.exploding; }).map(function(m) { return [m.x, m.y]; });
    if (cells.length <= 1) return true;
    var cellIdx = {};
    cells.forEach(function(c, i) { cellIdx[c[0] + ',' + c[1]] = i; });
    var total = cells.length;
    var DIRS = [[0,-1],[0,1],[-1,0],[1,0]];
    for (var s = 0; s < total; s++) {
        var visited = new Uint8Array(total);
        visited[s] = 1;
        var queue = [s], head = 0, count = 1;
        while (head < queue.length) {
            var cur = cells[queue[head++]];
            for (var d = 0; d < 4; d++) {
                var nx = cur[0], ny = cur[1];
                var ddx = DIRS[d][0], ddy = DIRS[d][1];
                while (!isWallAt(nx + ddx, ny + ddy)) { nx += ddx; ny += ddy; }
                var idx = cellIdx[nx + ',' + ny];
                if (idx !== undefined && !visited[idx]) {
                    visited[idx] = 1; count++; queue.push(idx);
                }
            }
        }
        if (count !== total) return false;
    }
    return true;
}

function _findSpawnCandidates() {
    var candidates = [];
    for (var y = 0; y < GRID_H; y++) {
        for (var x = 0; x < GRID_W; x++) {
            if (walls.some(function(w) { return w.x === x && w.y === y; })) continue;
            if (monsters.some(function(m) { return !m.exploding && m.x === x && m.y === y; })) continue;
            if (!_isSlideReachable(x, y)) continue;
            candidates.push([x, y]);
        }
    }
    // Prefer cells along the inner border (one step inside the wall ring)
    var border = candidates.filter(function(c) {
        return c[0] === 1 || c[0] === GRID_W - 2 || c[1] === 1 || c[1] === GRID_H - 2;
    });
    return border.length > 0 ? border : candidates;
}

function _weightedColorPick() {
    var pool = [];
    Object.keys(orderCounts).forEach(function(color) {
        var rem = orderCounts[color];
        for (var i = 0; i < rem; i++) pool.push(color);
    });
    if (pool.length === 0) {
        var all = Object.keys(colorHex);
        return all[Math.floor(Math.random() * all.length)];
    }
    return pool[Math.floor(Math.random() * pool.length)];
}

function _spawnCube() {
    var candidates = _findSpawnCandidates();
    if (candidates.length === 0) return;
    var cell = candidates[Math.floor(Math.random() * candidates.length)];

    // Dört köşe için bağımsız renk seç → karışık quad renkli küp
    var colors = [0, 1, 2, 3].map(() => _weightedColorPick());
    var dominantColor = colors[0];

    var result = createCubeMesh(colors, false);
    var pos3D  = getPos3D(cell[0], cell[1]);
    result.group.position.set(pos3D.x, -0.88, pos3D.z);
    result.group.scale.setScalar(0); // pop-in başlangıcı
    scene.add(result.group);
    sceneObjects.push(result.group);
    monsters.push({
        id: Date.now() + Math.random(),
        x: cell[0], y: cell[1],
        colors: colors,
        mesh: result.group, iceMesh: null,
        exploding: false, scaleState: 0.0, bumpPhase: 'none',
        frozen: false, iceHealth: 0, iceLabel: null,
        _explosionColor: dominantColor,
        _spawning: true
    });
}

// ─── Yardımcı: renk adı → CSS renk dizesi ──────────────────────────────────

function _colorToCss(colorName) {
    var n = colorHex[colorName];
    if (n === undefined) return '#ffffff';
    return '#' + n.toString(16).padStart(6, '0');
}

// ─── Yardımcı: ölen küpü Order badge'ine doğru uçur ───────────────────────

function _flyToOrderBadge(cube) {
    var color    = cube._explosionColor || 'green';
    var cssColor = _colorToCss(color);

    // 3-boyutlu konumu ekran koordinatlarına dönüştür
    var pos  = cube.mesh.position.clone();
    pos.project(camera);
    var canvas = renderer.domElement;
    var rect   = canvas.getBoundingClientRect();
    var startX = ( pos.x *  0.5 + 0.5) * rect.width  + rect.left;
    var startY = (-pos.y *  0.5 + 0.5) * rect.height + rect.top;

    // Hedef: bu rengin Order badge'i
    var badge   = document.getElementById('order-badge-' + color);
    var targetX = startX, targetY = startY;
    if (badge) {
        var br  = badge.getBoundingClientRect();
        targetX = br.left + br.width  / 2;
        targetY = br.top  + br.height / 2;
    }

    // Uçan küçük kare oluştur
    var el = document.createElement('div');
    el.style.cssText = [
        'position:fixed',
        'width:20px',
        'height:20px',
        'border-radius:5px',
        'background:' + cssColor,
        'box-shadow:0 0 8px ' + cssColor,
        'left:' + startX + 'px',
        'top:'  + startY + 'px',
        'transform:translate(-50%,-50%) scale(1)',
        'pointer-events:none',
        'z-index:9999',
        'transition:left 0.45s cubic-bezier(.4,0,.2,1),' +
                    'top 0.45s cubic-bezier(.4,0,.2,1),' +
                    'transform 0.45s ease-in,' +
                    'opacity 0.45s ease-in'
    ].join(';');
    document.body.appendChild(el);

    // CSS geçişini bir sonraki karede tetikle
    requestAnimationFrame(function() {
        requestAnimationFrame(function() {
            el.style.left      = targetX + 'px';
            el.style.top       = targetY + 'px';
            el.style.transform = 'translate(-50%,-50%) scale(0.15)';
            el.style.opacity   = '0';
        });
    });
    setTimeout(function() { el.remove(); }, 550);
}

// ─── Arka plan: ölü küp silme + spawn (move'u bloklamaz) ─────────────────

function _postMoveBackground() {
    const dead = monsters.filter(m => !m.exploding && m.colors.every(c => c === null));
    dead.forEach(m => {
        m.exploding  = true;
        m.bumpPhase  = 'shrink';
        m.scaleState = 1.0;
        _flyToOrderBadge(m);
    });
    if (dead.length > 0) setTimeout(() => playSound('pop'), 50);

    // Kazanma kontrolü (orderCounts zaten senkron güncellendi)
    if (_ordersComplete()) {
        stopTimer();
        setTimeout(() => {
            dead.forEach(m => { scene.remove(m.mesh); if (m.iceLabel) m.iceLabel.remove(); });
            monsters = monsters.filter(m => !m.exploding);
            if (currentLevel >= 0) {
                currentLevel = (currentLevel + 1) % levels.length;
                loadLevel(currentLevel);
            }
        }, 600);
        return;
    }

    // Uçma animasyonu bitince sil; ardından kısa beklemeyle spawn et
    setTimeout(() => {
        dead.forEach(m => { scene.remove(m.mesh); if (m.iceLabel) m.iceLabel.remove(); });
        monsters = monsters.filter(m => !m.exploding);

        if (monsters.length === 0) {
            stopTimer();
            if (currentLevel >= 0) {
                currentLevel = (currentLevel + 1) % levels.length;
                setTimeout(() => loadLevel(currentLevel), 400);
            }
            return;
        }

        // Silme bittikten sonra kısa görsel boşluk, sonra spawn
        setTimeout(() => {
            if (getTimeLeft() <= 0) return;
            // Boş hücre sayısını hesapla (ölmekte olanlar dahil değil)
            var emptyCells = 0;
            for (var ey = 0; ey < GRID_H; ey++) {
                for (var ex = 0; ex < GRID_W; ex++) {
                    if (walls.some(function(w) { return w.x === ex && w.y === ey; })) continue;
                    if (monsters.some(function(m) { return !m.exploding && m.x === ex && m.y === ey; })) continue;
                    emptyCells++;
                }
            }
            // 2+ boş yer varsa en az 1 spawn, çok yer varsa 2
            if (emptyCells >= 2) {
                var spawnCount = emptyCells >= 6 ? 2 : 1;
                for (var i = 0; i < spawnCount; i++) _spawnCube();
            }
        }, 250); // silme → spawn arası görsel boşluk
    }, 500);
}

// ─── Hareket ───────────────────────────────────────────────────────────────

async function move(dx, dy, cube) {
    if (!cube) cube = selM;
    if (!cube) return;
    isMoving = true;
    try {
        // 1. Küpü slayt pozisyonuna getir
        let crashed = false;
        while (true) {
            const nx = cube.x + dx;
            const ny = cube.y + dy;
            if (nx < 0 || nx >= GRID_W || ny < 0 || ny >= GRID_H ||
                walls.some(w => w.x === nx && w.y === ny)) break;
            const obstacle = monsters.find(m => m !== cube && !m.exploding && m.x === nx && m.y === ny);
            if (obstacle) { crashed = true; break; }
            cube.x = nx;
            cube.y = ny;
        }

        if (!crashed) setTimeout(() => playSound('hit'), 80);

        // 2. Görsel slide animasyonunun bitmesini bekle
        await new Promise(r => setTimeout(r, 160));

        // 3. Merge döngüsü: Merge → 300ms → mesh güncelle (büyüme) → 200ms → tekrar kontrol
        const SCAN_DIRS = [[1, 0], [0, 1]];
        let anyCancelEver = false;
        while (true) {
            // Tüm komşu çiftleri tara, bu turda eşleşen varsa iptal et
            let anyCancel = false;
            for (const m of monsters.slice()) {
                if (m.exploding || m.frozen) continue;
                for (const [ddx, ddy] of SCAN_DIRS) {
                    const nb = monsters.find(n =>
                        n !== m && !n.exploding && !n.frozen &&
                        n.x === m.x + ddx && n.y === m.y + ddy
                    );
                    if (!nb) continue;
                    m._explosionColor  = m.colors.find(c => c !== null) || 'green';
                    nb._explosionColor = nb.colors.find(c => c !== null) || 'green';
                    const result = applyCrashCancellationOnce(m, nb, ddx, ddy);
                    if (result) {
                        _deductOrders([result.color, result.color]);
                        anyCancel = true;
                        anyCancelEver = true;
                    }
                }
            }

            if (!anyCancel) break; // Bu turda hiç eşleşme olmadı, bitti

            playSound('cancel');
            if (anyCancelEver) damageIce();

            // 300ms: iptal animasyonu görünsün
            await new Promise(r => setTimeout(r, 300));

            // Mesh renklerini güncelle (büyüme/genişleme görsel)
            monsters.filter(m => !m.exploding).forEach(m => updateCubeMeshColors(m));
            playSound('expand');

            // 200ms: büyüme animasyonu görünsün, sonra tekrar tarama
            await new Promise(r => setTimeout(r, 200));
        }

    } finally {
        isMoving = false; // ← Oyuncu hemen tekrar oynayabilir
    }

    // Arka plan: ölü küpleri uçur, sil, spawn et (bloklamaz)
    _postMoveBackground();
}

// ─── Input ─────────────────────────────────────────────────────────────────

// Ekran koordinatına projekte edilmiş küpü bul
function _pickCubeAtScreen(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    const PICK_RADIUS_SQ = 80 * 80;
    let best = null, bestDist = Infinity;
    for (const m of monsters) {
        if (m.exploding || m.frozen || m._spawning) continue;
        projV.set(m.mesh.position.x, 0, m.mesh.position.z).project(camera);
        const sx = ( projV.x *  0.5 + 0.5) * rect.width  + rect.left;
        const sy = (-projV.y *  0.5 + 0.5) * rect.height + rect.top;
        const dx = clientX - sx, dy = clientY - sy;
        const d2 = dx * dx + dy * dy;
        if (d2 < PICK_RADIUS_SQ && d2 < bestDist) { bestDist = d2; best = m; }
    }
    return best;
}

function onPointerDown(e) {
    initAudio();
    selM = null;
    const picked = _pickCubeAtScreen(e.clientX, e.clientY);
    if (picked) {
        selM = picked;
        sX = e.clientX;
        sY = e.clientY;
        try { renderer.domElement.setPointerCapture(e.pointerId); } catch(_) {}
    }
}

function onPointerMove(e) {
    if (!selM || isMoving) return;
    const dX = e.clientX - sX;
    const dY = e.clientY - sY;
    if (Math.abs(dX) < 18 && Math.abs(dY) < 18) return;

    const cube = selM;
    selM = null;
    try { renderer.domElement.releasePointerCapture(e.pointerId); } catch(_) {}

    const dirX = Math.abs(dX) > Math.abs(dY) ? (dX > 0 ? 1 : -1) : 0;
    const dirY = dirX === 0 ? (dY > 0 ? 1 : -1) : 0;
    move(dirX, dirY, cube);
}

function onPointerUp(e) {
    selM = null;
    try { renderer.domElement.releasePointerCapture(e.pointerId); } catch(_) {}
}

function onKeyDown(e) {
    if (e.key.toLowerCase() === 'r' && !isMoving) {
        loadLevel(currentLevel >= 0 ? currentLevel : _loadedLevelObj);
    }
}

// ─── Animasyon Döngüsü ─────────────────────────────────────────────────────

function animate() {
    requestAnimationFrame(animate);
    tickParticlesAndTrails();

    monsters.forEach(m => {
        const t3D   = getPos3D(m.x, m.y);
        const distX = Math.abs(t3D.x - m.mesh.position.x);
        const distZ = Math.abs(t3D.z - m.mesh.position.z);

        if ((distX > 0.1 || distZ > 0.1) && Math.random() > 0.5 && !m.exploding && !m.frozen) {
            createTrail(m.mesh.position, colorHex[m.colors[0]] || 0xffffff);
        }

        m.mesh.position.x += (t3D.x - m.mesh.position.x) * 0.22;
        m.mesh.position.z += (t3D.z - m.mesh.position.z) * 0.22;

        if (m.exploding) {
            if (m.bumpPhase === 'up') {
                m.scaleState += 0.08;
                if (m.scaleState >= 1.25) m.bumpPhase = 'down';
            } else if (m.bumpPhase === 'down') {
                m.scaleState -= 0.15;
                if (m.scaleState <= 0) { m.scaleState = 0; m.mesh.visible = false; }
            } else if (m.bumpPhase === 'shrink') {
                // Badge'e uçarken 3D mesh küçülsün
                m.scaleState -= 0.09;
                if (m.scaleState <= 0) { m.scaleState = 0; m.mesh.visible = false; }
            }
            m.mesh.scale.setScalar(m.scaleState);
        } else if (m._spawning) {
            // Yeni doğan küp büyüsün (pop-in)
            m.scaleState = Math.min(1.0, m.scaleState + 0.11);
            m.mesh.scale.setScalar(m.scaleState);
            if (m.scaleState >= 1.0) m._spawning = false;
        }

        projV.set(m.mesh.position.x, 0.8, m.mesh.position.z).project(camera);
        const px = (projV.x *  0.5 + 0.5) * CANVAS_W;
        const py = (projV.y * -0.5 + 0.5) * CANVAS_H;

        if (m.frozen && m.iceLabel) {
            m.iceLabel.style.transform = `translate(-50%, -50%) translate(${px}px, ${py}px)`;
        }
    });

    renderer.render(scene, camera);
}
