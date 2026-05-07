var GRID_W = 8;
var GRID_H = 8;
var CANVAS_W = 360;
var CANVAS_H = 596;

var colorHex = {
    green:  0x64dd17,
    blue:   0x2962ff,
    red:    0xff1744,
    purple: 0xd500f9,
    yellow: 0xffea00
};

var charToColor = { G: 'green', B: 'blue', R: 'red', P: 'purple', Y: 'yellow' };

var scene    = new THREE.Scene();
var camera   = new THREE.PerspectiveCamera(45, CANVAS_W / CANVAS_H, 0.1, 1000);
var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });

var particles = [];
var trails    = [];
var _floorMesh  = null;
var _rimMeshes  = [];

var sharedWallGeo = _createRoundedWallGeometry();
var sharedWallMat = new THREE.MeshStandardMaterial({ color: 0x4E42AE, metalness: 0.1, roughness: 0.2 });
var _sharedStudGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.09, 14);

function setupRenderer() {
    camera.position.set(0, 19, 4);
    camera.lookAt(0, 0, 0);

    renderer.setSize(CANVAS_W, CANVAS_H);
    renderer.shadowMap.enabled = true;
    document.getElementById('game-wrapper').appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 15, 5);
    dirLight.castShadow = true;
    scene.add(dirLight);

    // Damalı zemin (level yüklenince updateFloor() tarafından yenilenir)
    updateFloor(GRID_W, GRID_H);
}

function updateFloor(w, h) {
    GRID_W = w;
    GRID_H = h;
    var scale = Math.max(w, h) / 8;
    camera.position.set(0, 19 * scale, 4 * scale);
    camera.lookAt(0, 0, 0);

    if (_floorMesh) { scene.remove(_floorMesh); _floorMesh = null; }
    _rimMeshes.forEach(function(m) { scene.remove(m); });
    _rimMeshes = [];

    // Recessed grid floor — sunk by one cube height (0.88)
    var floorMat = new THREE.MeshStandardMaterial({ map: _createCheckerboardTexture(w, h), roughness: 0.9, metalness: 0.0 });
    _floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), floorMat);
    _floorMesh.rotation.x = -Math.PI / 2;
    _floorMesh.position.y = -0.88;
    _floorMesh.receiveShadow = true;
    scene.add(_floorMesh);

    // Raised rim (border frame) surrounding the grid
    var RIM   = 1.4;    // border width in world units
    var RIM_H = 1.2;    // total rim height: covers the 0.88 pit + 0.32 above surface
    var rimY  = -0.88 + RIM_H / 2;  // centre so bottom aligns with pit floor
    var rimMat = new THREE.MeshStandardMaterial({ color: 0x2D2870, roughness: 0.5, metalness: 0.35 });

    // Left & Right slabs — full height including corners
    _addRimSlab(-w / 2 - RIM / 2, rimY, 0,  RIM, RIM_H, h + RIM * 2, rimMat);
    _addRimSlab( w / 2 + RIM / 2, rimY, 0,  RIM, RIM_H, h + RIM * 2, rimMat);
    // Top & Bottom slabs — middle section (corners already covered above)
    _addRimSlab(0, rimY, -h / 2 - RIM / 2,  w, RIM_H, RIM, rimMat);
    _addRimSlab(0, rimY,  h / 2 + RIM / 2,  w, RIM_H, RIM, rimMat);
}

function _addRimSlab(x, y, z, sx, sy, sz, mat) {
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow  = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    _rimMeshes.push(mesh);
}

function getPos3D(gridX, gridY) {
    return { x: gridX - GRID_W / 2 + 0.5, z: gridY - GRID_H / 2 + 0.5 };
}

function createTrail(pos, color) {
    const t = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 0.05, 0.5),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5 })
    );
    t.position.set(pos.x, 0.05, pos.z);
    scene.add(t);
    trails.push({ mesh: t, life: 1.0 });
}

function createExplosion(pos, color) {
    for (let i = 0; i < 18; i++) {
        const p = new THREE.Mesh(
            new THREE.BoxGeometry(0.15, 0.15, 0.15),
            new THREE.MeshStandardMaterial({ color, metalness: 0.1, roughness: 0.2 })
        );
        p.position.set(pos.x, 0.5, pos.z);
        const vel = {
            x: (Math.random() - 0.5) * 0.3,
            y: Math.random() * 0.3,
            z: (Math.random() - 0.5) * 0.3
        };
        scene.add(p);
        particles.push({ mesh: p, vel, life: 1.0 });
    }
}

// ─── Quad-color cube mesh factory ─────────────────────────────────────────
// colors: [TL, TR, BL, BR] — color name keys from colorHex
// Quadrant layout (top view, XZ plane):
//   TL(-x,-z) | TR(+x,-z)
//   BL(-x,+z) | BR(+x,+z)
//
// Adjacent quads of the same colour are merged into a single wider box so
// the cube looks solid rather than split into 4 separate pieces.

// Compute a minimal list of axis-aligned rectangles that cover each colour's
// occupied quadrants, merging adjacent same-colour quads into one box.
function _computeMergedRects(colors) {
    const off = 0.24, qSz = 0.45, full = 0.93;
    // Priority order: largest spans first so the greedy loop always picks the
    // biggest possible merge (full > row/col > single).
    const SPANS = [
        { idxs:[0,1,2,3], x:0,    z:0,    w:full, d:full },
        { idxs:[0,1],     x:0,    z:-off, w:full, d:qSz  },
        { idxs:[2,3],     x:0,    z:+off, w:full, d:qSz  },
        { idxs:[0,2],     x:-off, z:0,    w:qSz,  d:full },
        { idxs:[1,3],     x:+off, z:0,    w:qSz,  d:full },
        { idxs:[0],       x:-off, z:-off, w:qSz,  d:qSz  },
        { idxs:[1],       x:+off, z:-off, w:qSz,  d:qSz  },
        { idxs:[2],       x:-off, z:+off, w:qSz,  d:qSz  },
        { idxs:[3],       x:+off, z:+off, w:qSz,  d:qSz  },
    ];
    const results = [];
    const colorGroups = {};
    colors.forEach(function(c, i) {
        if (c === null) return;
        if (!colorGroups[c]) colorGroups[c] = [];
        colorGroups[c].push(i);
    });
    Object.keys(colorGroups).forEach(function(color) {
        const remaining = new Set(colorGroups[color]);
        for (var si = 0; si < SPANS.length; si++) {
            if (remaining.size === 0) break;
            var span = SPANS[si];
            if (span.idxs.every(function(i) { return remaining.has(i); })) {
                results.push({ color: color, indices: span.idxs, x: span.x, z: span.z, w: span.w, d: span.d });
                span.idxs.forEach(function(i) { remaining.delete(i); });
            }
        }
    });
    return results;
}

// Build (or rebuild) merged quad geometry inside a THREE.Group.
function _buildMergedGeometry(group, colors) {
    const qH  = 0.88;
    const off = 0.22;
    const qPos = [[-off, -off], [off, -off], [-off, off], [off, off]];
    const rects = _computeMergedRects(colors);
    rects.forEach(function(rect) {
        const mat = new THREE.MeshStandardMaterial({ color: colorHex[rect.color], metalness: 0.1, roughness: 0.15 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(rect.w, qH, rect.d), mat);
        body.position.set(rect.x, qH / 2, rect.z);
        body.castShadow = true;
        group.add(body);
    });
}

function createCubeMesh(colors, isFrozen) {
    const group = new THREE.Group();
    _buildMergedGeometry(group, colors);

    let iceMesh = null;
    if (isFrozen) {
        const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0.6, roughness: 0.1, metalness: 0.5 });
        iceMesh = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.96), iceMat);
        iceMesh.position.y = 0.48;
        group.add(iceMesh);
    }

    return { group, iceMesh };
}

// Rebuild the cube's visual geometry to match the current colours array.
function updateCubeMeshColors(monster) {
    const ice = monster.iceMesh;
    monster.mesh.children.slice().forEach(function(c) { if (c !== ice) monster.mesh.remove(c); });
    _buildMergedGeometry(monster.mesh, monster.colors);
}

function tickParticlesAndTrails() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.mesh.position.add(p.vel);
        p.vel.y -= 0.012;
        p.life  -= 0.025;
        p.mesh.scale.setScalar(Math.max(0, p.life));
        if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); }
    }
    for (let i = trails.length - 1; i >= 0; i--) {
        const t = trails[i];
        t.life -= 0.03;
        t.mesh.scale.setScalar(Math.max(0, t.life));
        t.mesh.material.opacity = t.life * 0.5;
        if (t.life <= 0) { scene.remove(t.mesh); trails.splice(i, 1); }
    }
}

function clearTrails() {
    trails.forEach(t => scene.remove(t.mesh));
    trails.length = 0;
}

// --- Yardımcı (private) ---
function _createCheckerboardTexture(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx   = canvas.getContext('2d');
    const stepX = 512 / w;
    const stepY = 512 / h;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            ctx.fillStyle = ((x + y) % 2 === 0) ? '#292466' : '#20205C';
            ctx.fillRect(x * stepX, y * stepY, stepX, stepY);
        }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    return tex;
}

function _createRoundedWallGeometry() {
    const shape = new THREE.Shape();
    const ws = 0.46, wr = 0.12;
    shape.moveTo(-ws + wr, -ws);
    shape.lineTo(ws - wr, -ws);      shape.quadraticCurveTo(ws, -ws, ws, -ws + wr);
    shape.lineTo(ws, ws - wr);       shape.quadraticCurveTo(ws, ws, ws - wr, ws);
    shape.lineTo(-ws + wr, ws);      shape.quadraticCurveTo(-ws, ws, -ws, ws - wr);
    shape.lineTo(-ws, -ws + wr);     shape.quadraticCurveTo(-ws, -ws, -ws + wr, -ws);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.8, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.04, bevelThickness: 0.04, curveSegments: 4 });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0.04, 0);
    return geo;
}
