// Ιατρείο Β΄ ορόφου — Παναγή Κυριακού 12, Μαρούσι
// Every wall below is traced from the architect's PDF (κάτοψη 1:50, A2 sheet).
// Coordinates are PDF points; 1 m = 56.6929 pt at 1:50.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ------------------------------------------------------------------ */
/* units                                                               */
/* ------------------------------------------------------------------ */
const S = 56.6929;                 // pt per metre (1:50)
const OX = 326.3, OY = 276.5;      // origin: inner NW corner of the office
const mx = x => (x - OX) / S;
const mz = y => (y - OY) / S;
const H = 2.90;                    // clear ceiling height
const SLAB = 0.30;
const FLOOR_Y = -6.40;             // street level (2nd floor)
const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// North arrow on the drawing points to the bottom of the sheet, rotated 10.6°.
const NORTH = new THREE.Vector2(4.7, 25).normalize();     // plan (x, y) == three (x, z)
const EAST = new THREE.Vector2(-NORTH.y, NORTH.x);
const LAT = 38.0485, LON = 23.8060;                        // Μαρούσι

const isTouch = matchMedia('(pointer:coarse)').matches;
const lowEnd = isTouch && Math.min(screen.width, screen.height) < 500;

/* ------------------------------------------------------------------ */
/* renderer / scene                                                    */
/* ------------------------------------------------------------------ */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio || 1, 3);   // native resolution; lowered only if the device can't keep up
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;            // static scene: re-render shadows only when the sun moves

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.28;

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 1500);
camera.rotation.order = 'YXZ';

/* ------------------------------------------------------------------ */
/* procedural textures                                                 */
/* ------------------------------------------------------------------ */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvasTex(size, draw, { repeat = 1, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// light natural oak planks — texture tile = 2.4 m
const OAK_TILE = 2.4;
const oakFloorTex = canvasTex(2048, (g, n) => {
  const r = rng(7); const pxm = n / OAK_TILE; const pw = 0.19 * pxm;
  const tones = ['#d3b28b', '#cdaa82', '#d8b993', '#c9a57d', '#d6b68f', '#cfae86'];
  for (let row = 0; row * pw < n; row++) {
    let x = -r() * 1.6 * pxm;
    while (x < n) {
      const len = (1.3 + r() * 1.1) * pxm;
      g.fillStyle = tones[(r() * tones.length) | 0];
      g.fillRect(x, row * pw, len, pw);
      // grain
      for (let k = 0; k < 26; k++) {
        const y = row * pw + r() * pw; const a = 0.03 + r() * 0.07;
        g.strokeStyle = r() > 0.5 ? `rgba(120,82,45,${a})` : `rgba(255,240,215,${a})`;
        g.lineWidth = 0.6 + r() * 1.6; g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s <= 8; s++) g.lineTo(x + len * s / 8, y + Math.sin(s * 1.3 + k) * (r() * 2.2));
        g.stroke();
      }
      if (r() > 0.6) { g.fillStyle = 'rgba(110,72,40,.10)'; g.beginPath(); g.ellipse(x + r() * len, row * pw + pw / 2, 5 + r() * 6, 2 + r() * 2, 0, 0, 7); g.fill(); }
      g.fillStyle = 'rgba(80,55,30,.28)'; g.fillRect(x, row * pw, 2, pw);
      x += len;
    }
    g.fillStyle = 'rgba(80,55,30,.24)'; g.fillRect(0, row * pw, n, 1.6);
  }
}, { repeat: 1 / OAK_TILE });
const oakTex = canvasTex(1024, (g, n) => {
  const r = rng(11); g.fillStyle = '#c9a47a'; g.fillRect(0, 0, n, n);
  for (let k = 0; k < 340; k++) {
    const x = r() * n; const a = 0.03 + r() * 0.08;
    g.strokeStyle = r() > 0.45 ? `rgba(118,78,42,${a})` : `rgba(250,232,205,${a})`;
    g.lineWidth = 0.6 + r() * 2.2; g.beginPath(); g.moveTo(x, 0);
    for (let s = 0; s <= 10; s++) g.lineTo(x + Math.sin(s * 0.9 + k) * 3 * r(), n * s / 10); g.stroke();
  }
});
function stoneTex(seed, base, grout, tileM, tilesPerTex, speck) {
  return canvasTex(1024, (g, n) => {
    const r = rng(seed); const t = n / tilesPerTex;
    for (let i = 0; i < tilesPerTex; i++) for (let j = 0; j < tilesPerTex; j++) {
      const v = (r() - 0.5) * 8; const c = new THREE.Color(base).offsetHSL(0, 0, v / 255);
      g.fillStyle = '#' + c.getHexString(); g.fillRect(i * t, j * t, t, t);
    }
    for (let k = 0; k < 9000; k++) { g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${speck})` : `rgba(90,80,70,${speck})`; g.fillRect(r() * n, r() * n, 1.4, 1.4); }
    g.fillStyle = grout; for (let i = 0; i <= tilesPerTex; i++) { g.fillRect(i * t - 1.2, 0, 2.4, n); g.fillRect(0, i * t - 1.2, n, 2.4); }
  }, { repeat: 1 / (tileM * tilesPerTex) });
}
const bathTex = stoneTex(3, '#e5dfd6', 'rgba(170,160,148,.65)', 0.6, 4, 0.05);
const paverTex = stoneTex(5, '#d8d0c3', 'rgba(150,140,128,.7)', 0.6, 4, 0.07);
const tvTex = canvasTex(512, (g, n) => {
  const sky = g.createLinearGradient(0, 0, 0, n * 0.62);
  sky.addColorStop(0, '#9fb7c9'); sky.addColorStop(0.7, '#f1cfa3'); sky.addColorStop(1, '#f6b878');
  g.fillStyle = sky; g.fillRect(0, 0, n, n * 0.62);
  const sea = g.createLinearGradient(0, n * 0.62, 0, n); sea.addColorStop(0, '#5c7d92'); sea.addColorStop(1, '#2d4656');
  g.fillStyle = sea; g.fillRect(0, n * 0.62, n, n);
  g.fillStyle = 'rgba(255,214,150,.9)'; g.beginPath(); g.arc(n * 0.62, n * 0.56, n * 0.06, 0, 7); g.fill();
  g.fillStyle = '#3b4a3c'; g.beginPath(); g.moveTo(0, n * .62); g.lineTo(n * .18, n * .5); g.lineTo(n * .36, n * .62); g.fill();
});

/* ------------------------------------------------------------------ */
/* materials                                                           */
/* ------------------------------------------------------------------ */
const M = {
  wall: new THREE.MeshStandardMaterial({ color: 0xf3ece2, roughness: 0.93 }),
  cap: new THREE.MeshStandardMaterial({ color: 0x2c2a27, roughness: 0.9 }),
  ceiling: new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.95 }),
  floor: new THREE.MeshStandardMaterial({ map: oakFloorTex, roughness: 0.5, envMapIntensity: 0.6 }),
  bath: new THREE.MeshStandardMaterial({ map: bathTex, roughness: 0.35 }),
  paver: new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.85 }),
  oak: new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.55, color: 0xffffff }),
  oakDark: new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.6, color: 0xb59a7e }),
  fabric: new THREE.MeshStandardMaterial({ color: 0xebe4d8, roughness: 1 }),
  fabric2: new THREE.MeshStandardMaterial({ color: 0xdcd2c3, roughness: 1 }),
  leather: new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.55 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xe6dccd, roughness: 0.7 }),
  white: new THREE.MeshStandardMaterial({ color: 0xfbfaf8, roughness: 0.25 }),
  black: new THREE.MeshStandardMaterial({ color: 0x1d1c1b, roughness: 0.45, metalness: 0.4 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.5, metalness: 0.5 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb8925a, roughness: 0.3, metalness: 1 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xc2bcb2, roughness: 0.38, metalness: 0.55, envMapIntensity: 2.2 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xe6eef0, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide }),
  mirror: new THREE.MeshStandardMaterial({ color: 0xe4e8e8, roughness: 0.08, metalness: 0.9, envMapIntensity: 3.2 }),
  screen: new THREE.MeshStandardMaterial({ map: tvTex, emissive: 0xffffff, emissiveMap: tvTex, emissiveIntensity: 0.55, roughness: 0.2 }),
  led: new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffc77a, emissiveIntensity: 2.2 }),
  downlight: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1dc, emissiveIntensity: 0 }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x55703f, roughness: 0.8, flatShading: true }),
  olive: new THREE.MeshStandardMaterial({ color: 0x8a9a6c, roughness: 0.85, flatShading: true }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x6b5847, roughness: 1 }),
  pot: new THREE.MeshStandardMaterial({ color: 0xd9d0c3, roughness: 0.9 }),
  potDark: new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.8 }),
  ext: new THREE.MeshStandardMaterial({ color: 0xece6dc, roughness: 0.95 }),
  street: new THREE.MeshStandardMaterial({ color: 0x7f8f63, roughness: 1 }),
  ground: new THREE.MeshStandardMaterial({ color: 0xcfc8bb, roughness: 1 }),
  road: new THREE.MeshStandardMaterial({ color: 0x5f5d5a, roughness: 0.95 }),
  walk: new THREE.MeshStandardMaterial({ color: 0xbdb5a8, roughness: 1 }),
};

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */
const world = new THREE.Group(); scene.add(world);
const colliders = [];      // { pts:[[x,z]...], minx,maxx,minz,maxz }
const walkSurfaces = [];
const glassMeshes = [];
const ceilingGroup = new THREE.Group(); world.add(ceilingGroup);
const streetTrees = new THREE.Group(); scene.add(streetTrees);

function addCollider(poly) {
  const pts = poly.map(([x, y]) => [mx(x), mz(y)]);
  const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]);
  colliders.push({ pts, minx: Math.min(...xs), maxx: Math.max(...xs), minz: Math.min(...zs), maxz: Math.max(...zs) });
}
function shapeOf(poly, holes = []) {
  const sh = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(mx(x), -mz(y))));
  for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(mx(x), -mz(y)))));
  return sh;
}
function prism(poly, y0, y1, mat, { holes = [], shadow = true, parent = world } = {}) {
  const g = new THREE.ExtrudeGeometry(shapeOf(poly, holes), { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
  const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
// wall piece: dark cap on top like an architectural section, white sides
function wall(poly, y0 = 0, y1 = H, { collide = y0 < 1.0, mat = M.wall } = {}) {
  if (collide === undefined) collide = y0 < 1.0;
  const top = y1 >= H ? H + 0.22 : y1, bot = y0 <= 0 && y1 > 1.5 ? -0.08 : y0;   // run into the slabs: no light leaks at joints
  prism(poly, bot, top, [M.cap, mat]);
  if (collide) addCollider(poly);
}
function planeFloor(poly, y, mat, { holes = [], walk = true } = {}) {
  const g = new THREE.ShapeGeometry(shapeOf(poly, holes)); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; world.add(m);
  if (walk) walkSurfaces.push(m); return m;
}
// box from plan rectangle (pt) and heights (m)
function box(x0, y0, x1, y1, b, t, mat, { round = 0, collide = false, cast = true, parent = world } = {}) {
  const w = Math.abs(mx(x1) - mx(x0)), d = Math.abs(mz(y1) - mz(y0)), h = t - b;
  const geo = round > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(round, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set((mx(x0) + mx(x1)) / 2, b + h / 2, (mz(y0) + mz(y1)) / 2);
  m.castShadow = cast; m.receiveShadow = true; parent.add(m);
  if (collide) addCollider(R(x0, y0, x1, y1));
  return m;
}
// box between two plan points (for door leaves, panels)
function slab(ax, ay, bx, by, thick, b, t, mat) {
  const A = new THREE.Vector2(mx(ax), mz(ay)), B = new THREE.Vector2(mx(bx), mz(by));
  const L = A.distanceTo(B);
  const m = new THREE.Mesh(new THREE.BoxGeometry(L, t - b, thick), mat);
  m.position.set((A.x + B.x) / 2, (b + t) / 2, (A.y + B.y) / 2);
  m.rotation.y = Math.atan2(-(B.y - A.y), B.x - A.x);
  m.castShadow = mat !== M.glass; m.receiveShadow = true; world.add(m);
  if (mat === M.glass) glassMeshes.push(m);
  return m;
}
function cyl(x, y, rTop, rBot, b, t, mat, seg = 32, { collide = 0 } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, t - b, seg), mat);
  m.position.set(mx(x), (b + t) / 2, mz(y)); m.castShadow = true; m.receiveShadow = true; world.add(m);
  if (collide) { const r = collide * S, n = 10; addCollider(Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 6.283), y + r * Math.sin(i / n * 6.283)])); }
  return m;
}

/* ------------------------------------------------------------------ */
/* openings: lintels / sills and glazing                               */
/* ------------------------------------------------------------------ */
function lintel(x0, y0, x1, y1, head = 2.10) { wall(R(x0, y0, x1, y1), head, H, { collide: false }); }
function glazing(x0, y0, x1, y1, sill, head, mode = 'fixed') {
  if (sill > 0) wall(R(x0, y0, x1, y1), 0, sill);
  lintel(x0, y0, x1, y1, head);
  const alongX = (x1 - x0) > (y1 - y0);
  const c = alongX ? (y0 + y1) / 2 : (x0 + x1) / 2;
  const a = alongX ? x0 : y0, b = alongX ? x1 : y1;
  const P = (s, off) => alongX ? [s, c + off] : [c + off, s];
  const f = 0.045 * S;     // frame profile
  // outer frame
  const seg = (s0, s1, off, bb, tt, mat, th) => { const p = P(s0, off), q = P(s1, off); return slab(p[0], p[1], q[0], q[1], th, bb, tt, mat); };
  seg(a, a + f, 0, sill, head, M.frame, 0.07); seg(b - f, b, 0, sill, head, M.frame, 0.07);
  seg(a, b, 0, head - 0.045, head, M.frame, 0.07); seg(a, b, 0, sill, sill + 0.03, M.frame, 0.07);
  if (mode === 'slide') {
    const mid = a + (b - a) * 0.52;
    const panel = (s0, s1, off) => {
      seg(s0, s1, off, sill + 0.03, head - 0.045, M.glass, 0.014);
      seg(s0, s0 + f * 0.8, off, sill + 0.03, head - 0.045, M.frame, 0.04);
      seg(s1 - f * 0.8, s1, off, sill + 0.03, head - 0.045, M.frame, 0.04);
      seg(s0, s1, off, head - 0.09, head - 0.045, M.frame, 0.04);
      seg(s0, s1, off, sill + 0.03, sill + 0.08, M.frame, 0.04);
    };
    const o = 0.022 * S;
    panel(a + f, mid, -o); panel(a + f + 0.06 * S, mid + 0.06 * S, o);  // second leaf slid over the first: half the width is open
    addCollider(alongX ? R(a, y0, mid + 0.06 * S, y1) : R(x0, a, x1, mid + 0.06 * S));
  } else {
    seg(a + f, b - f, 0, sill + 0.03, head - 0.045, M.glass, 0.014);
    if (b - a > 1.2 * S) seg((a + b) / 2 - f / 2, (a + b) / 2 + f / 2, 0, sill, head, M.frame, 0.06);
    addCollider(R(x0, y0, x1, y1));
  }
}
function doorLeaf(hx, hy, ex, ey, h = 2.08) {
  slab(hx, hy, ex, ey, 0.042, 0.005, h, M.oak);
  // handle near the free end
  const t = 0.88; const px = hx + (ex - hx) * t, py = hy + (ey - hy) * t;
  const L = Math.hypot(ex - hx, ey - hy); const nx = -(ey - hy) / L, ny = (ex - hx) / L;
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.14), M.black);
    m.position.set(mx(px + nx * s * 0.04 * S), 1.02, mz(py + ny * s * 0.04 * S));
    m.rotation.y = Math.atan2(-(ey - hy), ex - hx) + Math.PI / 2;
    world.add(m);
  }
}

/* ------------------------------------------------------------------ */
/* WALLS — traced from the PDF                                         */
/* ------------------------------------------------------------------ */
// north party / exterior wall (follows the slanted boundary 9–8)
wall([[312.1, 260.6], [425.3, 253.6], [426.4, 270.5], [331.9, 276.5], [331.9, 300.4], [312.1, 300.4]]);
wall(R(306.4, 261.0, 312.1, 306.1));
wall(R(312.1, 300.4, 326.3, 306.1));
wall([[425.3, 253.6], [629.6, 240.7], [629.6, 254.9], [587.0, 257.6], [581.4, 258.0], [426.1, 267.7]]);
wall([[629.6, 240.7], [658.0, 238.9], [658.0, 265.5], [629.6, 265.5]]);
wall([[658.0, 238.9], [813.8, 229.2], [813.8, 243.4], [658.0, 253.1]]);
wall(R(768.5, 243.4, 813.8, 268.8));                              // shaft
// stair + lift core
wall(R(813.8, 229.2, 830.9, 342.0));
wall(R(816.6, 341.4, 830.9, 419.0));
wall([[830.9, 228.1], [1007.6, 217.0], [1008.8, 276.5], [1011.7, 407.3], [997.6, 407.4], [994.7, 276.8], [994.3, 234.2], [895.6, 241.1], [830.6, 242.3]]);
wall([[898.9, 409.7], [1011.7, 407.3], [1014.5, 534.7], [901.7, 537.2], [901.3, 523.1], [1000.1, 520.9], [997.9, 421.7], [899.2, 423.8]]);
wall(R(899.2, 521.0, 915.0, 549.0));
wall(R(915.0, 423.8, 921.0, 521.0), 0, H, { mat: M.steel });         // lift doors face
wall(R(830.9, 524.4, 850.2, 538.4));
glazing(850.2, 524.4, 899.2, 538.4, 0.90, 2.30);                     // lobby window
// entrance (1.00 / 2.10)
lintel(816.6, 419.0, 830.9, 475.8);
wall(R(816.6, 475.8, 830.9, 583.8));
// south-east exterior + bay
wall([[813.8, 583.8], [830.9, 583.8], [830.9, 538.4], [836.5, 538.4], [836.5, 657.8], [847.8, 657.8], [847.8, 702.8], [833.6, 702.8], [833.6, 731.5], [775.6, 731.5], [775.6, 711.6], [813.8, 711.6]]);
glazing(696.1, 711.6, 775.6, 731.5, 1.10, 2.20);                     // bay window 1.40/2.20, sill 1.10
wall([[615.4, 666.2], [658.0, 666.2], [658.0, 711.6], [696.1, 711.6], [696.1, 731.5], [638.0, 731.5], [638.0, 702.8], [623.9, 702.8], [623.9, 686.2], [615.4, 686.2]]);
glazing(530.4, 666.2, 615.4, 686.2, 0, 2.20, 'slide');               // waiting → balcony 3 (1.50/2.20)
wall(R(479.3, 666.2, 530.4, 686.2));
glazing(394.3, 666.2, 479.3, 686.2, 0, 2.20, 'slide');               // exam → balcony 3 (1.50/2.20)
wall(R(331.9, 666.2, 394.3, 686.2));
wall(R(312.1, 584.2, 331.9, 686.2));
wall(R(295.1, 657.8, 337.6, 703.2));
// west exterior
wall(R(306.4, 391.2, 326.3, 584.2));
wall(R(306.4, 584.2, 312.1, 657.8));
glazing(306.4, 306.1, 326.3, 391.2, 0, 2.20, 'slide');               // office → balcony 4 (1.60/2.20)
// interior partitions
wall(R(581.4, 258.0, 587.0, 292.2));
lintel(581.4, 292.2, 587.0, 337.4);                                  // bathroom door 0.80/2.10
wall(R(581.4, 337.4, 587.0, 452.2));
wall(R(326.3, 446.4, 363.1, 452.2));
lintel(363.1, 446.4, 453.8, 452.2);                                  // sliding doors office ↔ exam
wall(R(453.8, 446.4, 504.8, 452.2));
lintel(504.8, 446.4, 555.8, 452.2);                                  // office door 0.90/2.10
wall(R(555.8, 446.4, 587.0, 452.2));
lintel(490.7, 452.2, 496.3, 505.9);                                  // exam door 0.90/2.10
wall(R(490.7, 505.9, 496.3, 666.2));
wall(R(587.0, 340.3, 762.8, 346.0));
wall(R(762.8, 244.0, 768.5, 346.0));
wall(R(728.8, 346.0, 734.4, 419.0));
wall(R(728.8, 413.4, 768.5, 419.0));
lintel(768.5, 413.4, 816.6, 419.0);                                  // WC door 0.80/2.10

// door leaves, swung as drawn
doorLeaf(553.8, 446.4, 553.8, 397.5);        // office
doorLeaf(490.7, 455.0, 441.0, 455.0);        // exam
doorLeaf(588.2, 334.6, 633.5, 334.6);        // bathroom
doorLeaf(810.6, 413.4, 810.6, 368.0);        // WC
doorLeaf(816.4, 423.0, 759.7, 423.0);        // entrance
// sliding oak doors office ↔ exam (one parked over the other)
slab(363.1, 449.3, 410.0, 449.3, 0.035, 0.01, 2.08, M.oak);
slab(366.0, 444.3, 412.9, 444.3, 0.035, 0.01, 2.08, M.oak);
addCollider(R(363.1, 443.0, 412.9, 451.0));

/* ------------------------------------------------------------------ */
/* floors, slabs, ceiling                                              */
/* ------------------------------------------------------------------ */
const OUTLINE = [[306.4, 261.0], [629.6, 240.7], [1007.6, 217.0], [1008.8, 276.5], [1014.5, 534.7], [836.5, 538.4], [836.5, 657.8], [847.8, 657.8], [847.8, 702.8], [833.6, 702.8], [833.6, 731.5], [638.0, 731.5], [638.0, 702.8], [623.9, 702.8], [623.9, 686.2], [337.6, 686.2], [337.6, 703.2], [295.1, 703.2], [295.1, 657.8], [306.4, 657.8]];
const STAIRWELL = [[831.0, 241.8], [994.5, 234.5], [997.6, 409.0], [831.0, 412.0]];
planeFloor(OUTLINE, 0.001, M.floor);
planeFloor(R(587.0, 246.0, 762.8, 340.3), 0.004, M.bath, { walk: false });
planeFloor([[768.5, 268.8], [813.8, 268.8], [813.8, 413.4], [734.4, 413.4], [734.4, 346.0], [768.5, 346.0]], 0.004, M.bath, { walk: false });
prism(OUTLINE, -SLAB, 0, M.ext);
// ceiling with the stairwell open
const extDS = M.ext.clone(); extDS.side = THREE.DoubleSide; const ceilDS = M.ceiling.clone(); ceilDS.side = THREE.DoubleSide;
prism(OUTLINE, H, H + SLAB, [ceilDS, ceilDS], { holes: [STAIRWELL], parent: ceilingGroup });
// upper floors (massing) — they shade the balconies like the real building will
prism(OUTLINE, H + SLAB, H + SLAB + 6.4, [extDS, extDS], { holes: [STAIRWELL], parent: ceilingGroup });
prism(STAIRWELL, H + SLAB + 3.0, H + SLAB + 3.3, ceilDS, { parent: ceilingGroup });
prism(OUTLINE, FLOOR_Y, -SLAB, M.ext);   // floors below

// balconies
const B3 = [[244.1, 566.8], [306.4, 566.8], [306.4, 686.2], [623.9, 686.2], [623.9, 765.5], [244.1, 765.5]];
const B4 = R(258.2, 262.0, 306.4, 405.5);
for (const b of [B3, B4]) { planeFloor(b, -0.02, M.paver); prism(b, -SLAB, -0.021, M.ext); }
function rail(x0, y0, x1, y1) {
  box(x0, y0, x1, y1, -0.02, 0.07, M.frame, { collide: true });
  const alongX = (x1 - x0) > (y1 - y0);
  if (alongX) slab(x0, (y0 + y1) / 2, x1, (y0 + y1) / 2, 0.016, 0.06, 1.05, M.glass);
  else slab((x0 + x1) / 2, y0, (x0 + x1) / 2, y1, 0.016, 0.06, 1.05, M.glass);
}
rail(244.1, 575.3, 252.6, 765.5); rail(252.6, 757.0, 615.4, 765.5); rail(615.4, 686.2, 623.9, 765.5); rail(272.4, 558.2, 306.4, 566.8);
wall(R(244.1, 558.2, 272.4, 575.3), -0.02, 1.1);
rail(263.9, 300.4, 272.4, 405.5); rail(272.4, 397.0, 306.4, 405.5);
wall(R(258.2, 264.0, 272.4, 300.4), -0.02, 1.1);
wall([[258.2, 264.0], [306.4, 261.0], [306.4, 269.5], [272.4, 271.7]], -0.02, 1.1);

/* ------------------------------------------------------------------ */
/* spiral stair (17 risers, as numbered on the drawing)                */
/* ------------------------------------------------------------------ */
{
  const cx = 916.3, cy = 322.9; const C = new THREE.Vector3(mx(cx), 0, mz(cy));
  const rise = (H + SLAB) / 18, rIn = 0.24, rOut = 1.42;
  const a0 = THREE.MathUtils.degToRad(100), da = THREE.MathUtils.degToRad(19);
  const core = new THREE.Mesh(new RoundedBoxGeometry(0.42, H, 0.42, 3, 0.08), M.wall);
  core.position.set(C.x, H / 2, C.z); core.castShadow = core.receiveShadow = true; world.add(core);
  const coreUp = new THREE.Mesh(new THREE.BoxGeometry(0.42, SLAB + 3.3, 0.42), M.wall);
  coreUp.position.set(C.x, H + (SLAB + 3.3) / 2, C.z); coreUp.castShadow = true; ceilingGroup.add(coreUp);
  for (let k = 0; k < 17; k++) {
    const a = a0 - k * da;   // plan angle (y down), stepping S → E → N → W
    const sh = new THREE.Shape();
    const s0 = a + da * 0.55, s1 = a - da * 0.55;
    sh.moveTo(Math.cos(s0) * rIn, -Math.sin(s0) * rIn);
    sh.lineTo(Math.cos(s0) * rOut, -Math.sin(s0) * rOut);
    sh.absarc(0, 0, rOut, -s0, -s1, false);
    sh.lineTo(Math.cos(s1) * rIn, -Math.sin(s1) * rIn);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.055, bevelEnabled: false, curveSegments: 8 });
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, M.oak); m.position.set(C.x, (k + 1) * rise - 0.055, C.z);
    m.castShadow = m.receiveShadow = true; world.add(m);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.008, 0.012), M.led);
    const am = a; led.position.set(C.x + Math.cos(am) * 0.9, (k + 1) * rise - 0.06, C.z + Math.sin(am) * 0.9);
    led.rotation.y = -am + Math.PI / 2; world.add(led);
  }
  addCollider(R(831.0, 241.0, 994.5, 357.0));
  addCollider(R(878.0, 357.0, 994.5, 409.0));
}

/* ------------------------------------------------------------------ */
/* furniture — positions from the drawing                              */
/* ------------------------------------------------------------------ */
// plants: instanced leaves on stems (ficus / olive)
const leafGeo = (() => {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.5, 0.45, 0, 1); sh.quadraticCurveTo(-0.5, 0.45, 0, 0);
  const g = new THREE.ShapeGeometry(sh, 4); g.rotateX(-Math.PI / 2); return g;
})();
const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, side: THREE.DoubleSide });
function plant(x, y, size = 1, kind = 'leaf', potMat = M.pot) {
  const r = 0.17 * size, olive = kind === 'olive';
  const pts = [[0, 0], [r * 0.78, 0], [r, 0.42 * size], [r * 0.93, 0.42 * size], [r * 0.9, 0.38 * size], [0, 0.38 * size]].map(([a, b]) => new THREE.Vector2(a, b));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), potMat); pot.position.set(mx(x), 0, mz(y)); pot.castShadow = pot.receiveShadow = true; world.add(pot);
  addCollider(Array.from({ length: 10 }, (_, i) => [x + (r + 0.04) * S * Math.cos(i / 10 * 6.283), y + (r + 0.04) * S * Math.sin(i / 10 * 6.283)]));
  const rand = rng((x * 13 + y * 7) | 0);
  const n = olive ? 520 : 150;
  const inst = new THREE.InstancedMesh(leafGeo, leafMat, n); inst.castShadow = true; inst.receiveShadow = true;
  const o = new THREE.Object3D(); const base = new THREE.Vector3(mx(x), 0.38 * size, mz(y));
  if (olive) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * size, 0.055 * size, 1.1 * size, 7), M.trunk);
    trunk.position.set(base.x, base.y + 0.55 * size, base.z); trunk.rotation.z = 0.06; trunk.castShadow = true; world.add(trunk);
  }
  const blobs = olive
    ? Array.from({ length: 6 }, () => new THREE.Vector3((rand() - 0.5) * 0.55, 1.1 + rand() * 0.55, (rand() - 0.5) * 0.55).multiplyScalar(size))
    : Array.from({ length: 5 }, (_, i) => new THREE.Vector3((rand() - 0.5) * 0.3, 0.35 + i * 0.22 + rand() * 0.1, (rand() - 0.5) * 0.3).multiplyScalar(size));
  for (let i = 0; i < n; i++) {
    const c = blobs[i % blobs.length]; const rad = (olive ? 0.32 : 0.24) * size;
    const u = rand() * 6.283, v = Math.acos(2 * rand() - 1), d = rad * Math.cbrt(rand());
    o.position.set(base.x + c.x + Math.sin(v) * Math.cos(u) * d, base.y + c.y + Math.cos(v) * d * 0.7, base.z + c.z + Math.sin(v) * Math.sin(u) * d);
    o.rotation.set(-0.5 + rand() * 1.1, u, (rand() - 0.5) * 0.8);
    const sc = (olive ? 0.07 : 0.16) * size * (0.75 + rand() * 0.5); o.scale.set(olive ? sc * 0.32 : sc * 0.62, 1, sc);
    o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
    inst.setColorAt(i, new THREE.Color().setHSL(olive ? 0.23 : 0.27, olive ? 0.16 : 0.32, (olive ? 0.48 : 0.3) + rand() * 0.1));
  }
  world.add(inst);
  if (!olive) {
    for (let k = 0; k < 3; k++) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 1.2 * size, 5), M.trunk);
      st.position.set(base.x + (rand() - 0.5) * 0.06, base.y + 0.6 * size, base.z + (rand() - 0.5) * 0.06); st.rotation.set((rand() - 0.5) * 0.25, 0, (rand() - 0.5) * 0.25); world.add(st);
    }
  }
}
// lounge chair: curved shell open toward the plan point (fx, fy)
function loungeChair(x, y, fx, fy, r = 0.38, mat = M.fabric) {
  const face = Math.atan2(mx(fx) - mx(x), mz(fy) - mz(y));
  const gap = Math.PI * 0.75;
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(r * (0.9 + 0.1 * Math.sin(t * Math.PI)), 0.16 + t * 0.56)); }
  pts.push(new THREE.Vector2(r - 0.07, 0.72), new THREE.Vector2(r - 0.07, 0.16));
  const shell = new THREE.Mesh(new THREE.LatheGeometry(pts, 40, gap / 2, Math.PI * 2 - gap), mat);
  shell.position.set(mx(x), 0, mz(y)); shell.rotation.y = face; shell.castShadow = shell.receiveShadow = true; world.add(shell);
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.03, r - 0.03, 0.2, 40), mat);
  seat.position.set(mx(x), 0.34, mz(y)); seat.castShadow = seat.receiveShadow = true; world.add(seat);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.8, 0.24, 32), M.oakDark);
  base.position.set(mx(x), 0.12, mz(y)); base.castShadow = true; world.add(base);
  addCollider(Array.from({ length: 10 }, (_, i) => [x + r * S * Math.cos(i / 10 * 6.283), y + r * S * Math.sin(i / 10 * 6.283)]));
}
function pouf(x, y, r = 0.27) {
  const pts = [[0, 0], [r * 0.82, 0], [r * 0.97, 0.06], [r, 0.2], [r * 0.97, 0.36], [r * 0.82, 0.42], [0, 0.44]].map(([a, b]) => new THREE.Vector2(a, b));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), M.fabric);
  m.position.set(mx(x), 0, mz(y)); m.castShadow = m.receiveShadow = true; world.add(m);
  addCollider(Array.from({ length: 10 }, (_, i) => [x + r * S * Math.cos(i / 10 * 6.283), y + r * S * Math.sin(i / 10 * 6.283)]));
}

// ΓΡΑΦΕΙΟ — desk 1.60×0.90, chair, two armchairs, wardrobe wall, tall cabinet
box(384, 333, 475, 384, 0.71, 0.75, M.oak, { round: 0.008 });
box(386, 337, 390, 380, 0, 0.71, M.oak); box(469, 337, 473, 380, 0, 0.71, M.oak);
box(392, 372, 467, 374, 0.25, 0.71, M.oakDark);
addCollider(R(384, 333, 475, 384));
box(416, 344, 448, 346.5, 0.8, 1.15, M.black); box(430, 346.5, 434, 352, 0.75, 0.82, M.black);
cyl(462, 345, 0.06, 0.06, 0.75, 0.76, M.brass); cyl(462, 345, 0.007, 0.007, 0.76, 1.1, M.brass, 8); cyl(462, 345, 0.03, 0.08, 1.1, 1.17, M.brass);
box(418, 306, 441, 330, 0.42, 0.5, M.black, { round: 0.02 }); box(418, 304, 441, 308, 0.5, 1.0, M.black, { round: 0.02 });
cyl(429.5, 318, 0.025, 0.025, 0.1, 0.42, M.steel, 8); cyl(429.5, 318, 0.26, 0.26, 0.04, 0.07, M.steel, 5);
loungeChair(371, 410, 400, 360); loungeChair(487, 410, 460, 360);
box(426, 268, 581.4, 285.5, 0, 2.55, M.oak, { collide: true });
for (let x = 426 + 31; x < 581; x += 31) box(x - 0.3, 285.4, x + 0.3, 285.7, 0.05, 2.5, M.oakDark, { cast: false });
box(564.5, 343.6, 581.4, 446.4, 0, 2.1, M.oak, { collide: true });
plant(345, 296, 1.15);

// ΕΞΕΤΑΣΤΗΡΙΟ — examination couch, stool, side cabinet
box(337, 509, 370, 609, 0.06, 0.48, M.oak, { round: 0.02, collide: true });
box(335, 507, 372, 611, 0.48, 0.64, M.leather, { round: 0.05 });
box(335, 507, 372, 527, 0.64, 0.72, M.leather, { round: 0.04 });
cyl(401, 584, 0.19, 0.19, 0.52, 0.58, M.leather, 32); cyl(401, 584, 0.02, 0.02, 0.06, 0.52, M.steel, 8); cyl(401, 584, 0.2, 0.2, 0.0, 0.05, M.steel, 5);
box(326.3, 470, 345, 497, 0, 0.85, M.oak, { collide: true });
plant(350, 645, 1.05, 'leaf', M.potDark);

// ΑΝΑΜΟΝΗ — L-sofa in the bay, coffee table, two poufs, armchair, TV wall
const sofa = (x0, y0, x1, y1) => box(x0, y0, x1, y1, 0.08, 0.42, M.fabric, { round: 0.06 });
box(760, 529, 808, 705, 0, 0.1, M.oakDark); box(673, 658, 760, 705, 0, 0.1, M.oakDark);
sofa(758, 527, 810, 656); sofa(671, 656, 810, 707);
box(797, 527, 810, 707, 0.4, 0.82, M.fabric2, { round: 0.06 });      // back along the east wall
box(671, 694, 797, 707, 0.4, 0.82, M.fabric2, { round: 0.06 });      // back along the bay
box(758, 527, 810, 540, 0.4, 0.62, M.fabric2, { round: 0.06 });      // arm
box(671, 656, 684, 707, 0.4, 0.62, M.fabric2, { round: 0.06 });      // arm
for (const [x, y] of [[783, 560], [783, 610], [700, 683], [740, 683]]) box(x - 9, y - 12, x + 9, y + 12, 0.4, 0.7, M.fabric2, { round: 0.07, cast: true });
addCollider(R(758, 527, 810, 707)); addCollider(R(671, 656, 810, 707));
box(687, 547, 733, 630, 0, 0.36, M.stone, { round: 0.06, collide: true });
box(700, 575, 718, 600, 0.36, 0.38, M.oakDark, { round: 0.005 });
pouf(636, 561); pouf(636, 603);
loungeChair(790, 497, 700, 560, 0.4, M.fabric2);
box(497, 529, 519, 642, 0.12, 0.48, M.oak, { round: 0.01, collide: true });
box(499, 531, 517, 640, 0.1, 0.12, M.led, { cast: false });
box(496.4, 557, 498.5, 616, 0.98, 1.62, M.black);
box(498.5, 558.5, 498.7, 614.5, 1.0, 1.6, M.screen, { cast: false });
plant(508, 516, 0.95);

// ΥΠΟΔΟΧΗ — slatted oak desk, chair, tall cabinetry behind
box(590, 415, 675, 449, 1.02, 1.07, M.oak, { round: 0.008 });
box(592, 417, 673, 446, 0, 1.02, M.oakDark);
for (let x = 591; x < 675; x += 3.4) box(x, 446, x + 1.7, 449.5, 0.04, 1.0, M.oak, { cast: false });
box(592, 449.4, 673, 449.6, 0.02, 0.04, M.led, { cast: false });
box(592, 417, 673, 432, 0.74, 0.77, M.oak);
addCollider(R(590, 415, 675, 450));
box(620, 425, 646, 427, 1.07, 1.4, M.black); box(631, 427, 635, 431, 1.07, 1.12, M.black);
box(620, 390, 646, 412, 0.42, 0.5, M.black, { round: 0.02 }); box(620, 388, 646, 392, 0.5, 0.95, M.black, { round: 0.02 });
cyl(633, 401, 0.025, 0.025, 0.1, 0.42, M.steel, 8); cyl(633, 401, 0.25, 0.25, 0.04, 0.07, M.steel, 5);
box(588, 346, 728.8, 364, 0, 0.9, M.oak, { collide: true });
box(588, 346, 728.8, 363, 0.9, 0.93, M.stone);
box(588, 346, 728.8, 356, 1.5, 2.55, M.oak);
box(588, 356, 728.8, 356.3, 1.48, 1.5, M.led, { cast: false });

// ΛΟΥΤΡΟ — vanity, basin, mirror, wall-hung WC, walk-in shower
box(650, 314, 717, 340, 0.45, 0.82, M.oak, { round: 0.01, collide: true });
box(650, 314, 717, 340, 0.82, 0.85, M.white);
box(670, 318, 697, 334, 0.85, 0.97, M.white, { round: 0.03 });
cyl(683.5, 337, 0.012, 0.012, 0.97, 1.12, M.black, 8);
box(655, 339.6, 712, 340.2, 1.05, 1.95, M.mirror, { cast: false });
box(676.5, 246, 697, 278, 0.28, 0.43, M.white, { round: 0.06, collide: true });
box(675, 244.5, 698.5, 249.5, 0.43, 1.2, M.white);
slab(723, 251, 723, 302, 0.012, 0.0, 2.0, M.glass); addCollider(R(721.5, 251, 724.5, 302));
cyl(745, 270, 0.12, 0.12, 2.18, 2.2, M.black, 24);
box(723.5, 300, 762.5, 340.2, 0, 0.012, M.bath, { cast: false });

// WC — toilet under the shaft, basin in the L
box(783, 270, 803, 300, 0.28, 0.43, M.white, { round: 0.06, collide: true });
box(781, 268.8, 805, 273, 0.43, 1.2, M.white);
box(734.4, 360, 750, 398, 0.78, 0.82, M.oak, { collide: true });
cyl(742, 379, 0.16, 0.12, 0.82, 0.95, M.white, 32);
box(734.5, 365, 735.2, 393, 1.05, 1.75, M.mirror, { cast: false });

// ΚΛΙΜΑΚΟΣΤΑΣΙΟ / lift lobby details
for (const s of [-1, 1]) box(915.5, 471.5 + s * 23, 916, 471.5 + s * 0.6, 0.0, 2.15, M.black, { cast: false });
box(914.2, 432.0, 915.0, 436.0, 1.05, 1.18, M.black, { cast: false });

// balconies — planters and loungers
plant(268, 600, 1.35, 'olive', M.potDark);
plant(565, 735, 1.15, 'olive', M.pot);
plant(289, 283, 1.15, 'leaf', M.potDark);
box(300, 712, 320, 745, 0, 0.42, M.oak, { round: 0.02, collide: true });
box(430, 715, 488, 745, 0, 0.32, M.oak, { round: 0.02, collide: true });
box(436, 717, 482, 743, 0.32, 0.4, M.fabric, { round: 0.04 });

/* ------------------------------------------------------------------ */
/* interior lights (warm, no shadows: cheap on phones)                 */
/* ------------------------------------------------------------------ */
const lamps = [];
for (const [x, y, i] of [[430, 365, 1], [410, 560, 1], [690, 585, 1.3], [640, 395, 1], [680, 295, 0.7], [785, 350, 0.5], [870, 470, 0.7], [600, 585, 1]]) {
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.01, 24), M.downlight);
  disc.position.set(mx(x), H - 0.004, mz(y)); ceilingGroup.add(disc);
  const L = new THREE.PointLight(0xffd8a8, 0, 7, 2); L.position.set(mx(x), H - 0.25, mz(y)); L.userData.base = 4.5 * i;
  world.add(L); lamps.push(L);
}

/* ------------------------------------------------------------------ */
/* context: street, ground, neighbours                                 */
/* ------------------------------------------------------------------ */
{
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), M.ground);
  g.rotation.x = -Math.PI / 2; g.position.set(mx(640), FLOOR_Y - 0.01, mz(500)); g.receiveShadow = true; scene.add(g);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(220, 8), M.road);
  road.rotation.x = -Math.PI / 2; road.position.set(mx(640), FLOOR_Y, mz(806) + 5.5); road.receiveShadow = true; scene.add(road);
  for (const off of [0.75, 10.25]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(220, 0.15, 1.5), M.walk);
    w.position.set(mx(640), FLOOR_Y + 0.07, mz(806) + off); w.receiveShadow = true; scene.add(w);
  }
  const bld = (x, z, w, d, h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.ext); m.position.set(x, FLOOR_Y + h / 2, z); m.castShadow = m.receiveShadow = true; scene.add(m); };
  // across the street only — adjoining neighbours are unknown, so they are not invented
  for (let i = -3; i <= 3; i++) bld(mx(640) + i * 12.5, mz(806) + 19 + (i % 2) * 1.5, 11, 14, 8 + ((i * 7 + 21) % 5) * 1.6);
  const r = rng(42);
  for (let i = -6; i <= 6; i++) {
    const x = mx(640) + i * 6.5 + r() * 1.5, z = mz(806) + 0.75;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 3.2, 8), M.trunk); t.position.set(x, FLOOR_Y + 1.6, z); t.castShadow = true; streetTrees.add(t);
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 + r() * 0.6, 3), M.street);
      c.position.set(x + (r() - 0.5) * 1.2, FLOOR_Y + 3.6 + r() * 1.2, z + (r() - 0.5) * 1.2); c.castShadow = true; streetTrees.add(c);
    }
  }
}

/* ------------------------------------------------------------------ */
/* sun + sky — real solar position for Μαρούσι                         */
/* ------------------------------------------------------------------ */
const sky = new Sky(); sky.scale.setScalar(1000); scene.add(sky);
const skyU = sky.material.uniforms;
skyU.turbidity.value = 3.2; skyU.rayleigh.value = 1.1; skyU.mieCoefficient.value = 0.004; skyU.mieDirectionalG.value = 0.82;

const hemi = new THREE.HemisphereLight(0xe3ebf3, 0xc2a888, 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
const CENTER = new THREE.Vector3(mx(640), 0, mz(500));
sun.target.position.copy(CENTER); scene.add(sun, sun.target);
sun.castShadow = true;
const SM = 4096;
sun.shadow.mapSize.set(SM, SM);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 120 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3;

function athensOffset(y, m, d) {        // EET/EEST: last Sunday Mar → last Sunday Oct
  const lastSun = mon => { const t = new Date(Date.UTC(y, mon + 1, 0)); return t.getUTCDate() - t.getUTCDay(); };
  if (m < 2 || m > 9) return 2; if (m > 2 && m < 9) return 3;
  return m === 2 ? (d >= lastSun(2) ? 3 : 2) : (d < lastSun(9) ? 3 : 2);
}
function solar(dateUTC) {
  const rad = Math.PI / 180;
  const n = dateUTC.getTime() / 86400000 + 2440587.5 - 2451545.0;
  const L = (280.460 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lam = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad, eps = (23.439 - 0.0000004 * n) * rad;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (280.46061837 + 360.98564736629 * n) % 360;
  const ha = (gmst + LON) * rad - ra, lat = LAT * rad;
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)) + Math.PI;
  return { el, az };
}
const state = { day: 'today', hour: 9.5, lampsMode: 'auto', lampsOn: false };
function dayParts() {
  const now = new Date();
  if (state.day === 'today') return [now.getFullYear(), now.getMonth(), now.getDate()];
  const [m, d] = state.day.split('-').map(Number); return [now.getFullYear(), m - 1, d];
}
const sunDir = new THREE.Vector3();
const MONTHS = ['Ιαν', 'Φεβ', 'Μαρ', 'Απρ', 'Μαΐ', 'Ιουν', 'Ιουλ', 'Αυγ', 'Σεπ', 'Οκτ', 'Νοε', 'Δεκ'];
const DIRS = ['Β', 'ΒΑ', 'Α', 'ΝΑ', 'Ν', 'ΝΔ', 'Δ', 'ΒΔ'];
function updateSun() {
  const [y, m, d] = dayParts();
  const hh = Math.floor(state.hour), mm = Math.round((state.hour - hh) * 60);
  const utc = new Date(Date.UTC(y, m, d, hh - athensOffset(y, m, d), mm));
  const { el, az } = solar(utc);
  const h = Math.cos(el);
  sunDir.set(h * (Math.sin(az) * EAST.x + Math.cos(az) * NORTH.x), Math.sin(el), h * (Math.sin(az) * EAST.y + Math.cos(az) * NORTH.y)).normalize();
  skyU.sunPosition.value.copy(sunDir);
  sun.position.copy(CENTER).addScaledVector(sunDir, 60);
  const e = Math.max(0, Math.sin(el));
  const warm = THREE.MathUtils.clamp(e / 0.5, 0, 1);
  sun.color.setRGB(1, 0.72 + 0.24 * warm, 0.5 + 0.38 * warm);
  sun.intensity = el > 0 ? 8.5 * Math.min(1, e * 3.2) : 0;
  sun.visible = el > -0.01;
  hemi.intensity = 0.1 + 0.62 * Math.min(1, Math.max(0, (el + 0.1) * 2.6));
  scene.environmentIntensity = 0.05 + 0.3 * Math.min(1, Math.max(0, (el + 0.1) * 2.6));
  renderer.toneMappingExposure = el > 0.05 ? 1.12 : 1.12 + (0.05 - el) * 2.2;
  if (state.lampsMode === 'auto') state.lampsOn = el < THREE.MathUtils.degToRad(10);
  applyLamps();
  renderer.shadowMap.needsUpdate = true;
  const t = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  document.getElementById('hourOut').textContent = t;
  document.getElementById('sunLabel').textContent = `${t} · ${d} ${MONTHS[m]}`;
  const deg = THREE.MathUtils.radToDeg;
  document.getElementById('sunMeta').textContent = el > 0
    ? `Ήλιος ${DIRS[Math.round(deg(az) / 45) % 8]} · ύψος ${deg(el).toFixed(0)}° · αζιμούθιο ${deg(az).toFixed(0)}°`
    : 'Ο ήλιος είναι κάτω από τον ορίζοντα';
}
function applyLamps() {
  for (const L of lamps) L.intensity = state.lampsOn ? L.userData.base : 0;
  M.downlight.emissiveIntensity = state.lampsOn ? 3 : 0;
  document.getElementById('lampToggle').classList.toggle('on', state.lampsOn);
}

/* ------------------------------------------------------------------ */
/* collision                                                           */
/* ------------------------------------------------------------------ */
const RAD = 0.24;
function inside(p, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > p.y) !== (zj > p.y) && p.x < (xj - xi) * (p.y - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function resolve(p) {
  for (let it = 0; it < 4; it++) {
    let moved = false;
    for (const c of colliders) {
      if (p.x < c.minx - RAD || p.x > c.maxx + RAD || p.y < c.minz - RAD || p.y > c.maxz + RAD) continue;
      let best = Infinity, bx = 0, bz = 0; const pts = c.pts;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, az] = pts[j], [qx, qz] = pts[i]; const dx = qx - ax, dz = qz - az;
        const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - az) * dz) / (dx * dx + dz * dz || 1)));
        const cx = ax + dx * t, cz = az + dz * t; const d = (p.x - cx) ** 2 + (p.y - cz) ** 2;
        if (d < best) { best = d; bx = cx; bz = cz; }
      }
      const d = Math.sqrt(best); const isIn = inside(p, pts);
      if (isIn || d < RAD) {
        let nx = p.x - bx, nz = p.y - bz; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
        if (isIn) { nx = -nx; nz = -nz; p.x = bx + nx * RAD; p.y = bz + nz * RAD; }
        else { p.x = bx + nx * RAD; p.y = bz + nz * RAD; }
        moved = true;
      }
    }
    if (!moved) break;
  }
  return p;
}

/* ------------------------------------------------------------------ */
/* rooms                                                               */
/* ------------------------------------------------------------------ */
const ROOMS = [
  { name: 'ΑΝΑΜΟΝΗ', chipName: 'Αναμονή', area: [496, 452, 816, 712], label: [690, 585], at: [600, 500], look: [760, 680] },
  { name: 'ΥΠΟΔΟΧΗ', chipName: 'Υποδοχή', area: [587, 346, 816, 505], label: [650, 420], at: [770, 480], look: [610, 400] },
  { name: 'ΓΡΑΦΕΙΟ', chipName: 'Γραφείο', area: [306, 258, 587, 452], label: [450, 360], at: [535, 425], look: [400, 330] },
  { name: 'ΕΞΕΤΑΣΤΗΡΙΟ', chipName: 'Εξεταστήριο', area: [306, 452, 496, 686], label: [410, 560], at: [462, 520], look: [345, 610] },
  { name: 'ΛΟΥΤΡΟ', chipName: 'Λουτρό', area: [587, 238, 765, 346], label: [690, 290], at: [604, 300], look: [740, 300] },
  { name: 'WC', chipName: 'WC', area: [729, 260, 816, 419], label: [790, 330], at: [778, 404], look: [792, 285] },
  { name: 'ΕΞΩΣΤΗΣ 3', chipName: 'Εξώστης 3', area: [240, 556, 630, 770], label: [450, 730], at: [560, 728], look: [260, 640] },
  { name: 'ΕΞΩΣΤΗΣ 4', chipName: 'Εξώστης 4', area: [250, 258, 306, 410], label: [285, 350], at: [289, 380], look: [230, 300] },
  { name: 'ΚΛΙΜΑΚΟΣΤΑΣΙΟ', chipName: 'Κλιμακοστάσιο', area: [816, 215, 1020, 545], label: [916, 330], at: [858, 470], look: [930, 330] },
];
const EYE = 1.62;
const player = new THREE.Vector2(mx(600), mz(500));
let yaw = 0, pitch = -0.04;
function lookAtPlan(x, y) { const dx = mx(x) - player.x, dz = mz(y) - player.y; yaw = Math.atan2(-dx, -dz); pitch = -0.05; }
function goRoom(r, instant) {
  hideHint();
  const tgt = new THREE.Vector2(mx(r.at[0]), mz(r.at[1]));
  if (mode !== 'walk') setMode('walk');
  if (instant) { player.copy(tgt); lookAtPlan(...r.look); return; }
  fadeTo(() => { player.copy(tgt); lookAtPlan(...r.look); walkTarget = null; glide = null; });
}
const fader = document.getElementById('fader');
function fadeTo(fn) {
  fader.classList.add('on');
  setTimeout(() => { fn(); requestAnimationFrame(() => fader.classList.remove('on')); }, 260);
}
let glide = null, walkTarget = null;

const roomsNav = document.getElementById('rooms');
const labelsEl = document.getElementById('labels');
ROOMS.forEach((r, i) => {
  const b = document.createElement('button'); b.textContent = r.chipName;
  b.onclick = () => goRoom(r); roomsNav.appendChild(b); r.chip = b;
  const l = document.createElement('button'); l.textContent = r.name; l.onclick = () => goRoom(r); labelsEl.appendChild(l); r.tag = l;
});

/* ------------------------------------------------------------------ */
/* modes: walk / model                                                 */
/* ------------------------------------------------------------------ */
let mode = 'walk';
const orbit = new OrbitControls(camera, canvas);
orbit.enabled = false; orbit.enableDamping = true; orbit.dampingFactor = 0.08;
orbit.target.set(mx(640), 0.6, mz(490));
orbit.minDistance = 6; orbit.maxDistance = 70; orbit.maxPolarAngle = THREE.MathUtils.degToRad(82);
let savedOrbit = null, walkHintShown = false;
function setMode(m) {
  mode = m; document.body.classList.toggle('model', m === 'model');
  document.querySelectorAll('.mode button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  ceilingGroup.visible = m === 'walk'; streetTrees.visible = m === 'walk';
  renderer.shadowMap.needsUpdate = true;
  if (m === 'model') {
    orbit.enabled = true; camera.fov = 38;
    if (savedOrbit) camera.position.copy(savedOrbit);
    else { const k = camera.aspect < 1 ? 1.95 : 1; camera.position.set(mx(640) - 7.5 * k, 15.5 * k, mz(490) + 13.5 * k); }
    orbit.update();
  } else {
    savedOrbit = camera.position.clone(); orbit.enabled = false; fitFov();
    if (!walkHintShown) {
      walkHintShown = true;
      hint.textContent = isTouch ? 'Σύρετε για να κοιτάξετε · Χειριστήριο κάτω αριστερά · Πατήστε στο δάπεδο για να πάτε εκεί'
        : 'Σύρετε για να κοιτάξετε · W A S D για κίνηση · Κλικ στο δάπεδο για να πάτε εκεί';
      hint.classList.remove('off'); setTimeout(hideHint, 5500);
    }
  }
  camera.updateProjectionMatrix();
}
document.querySelectorAll('.mode button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
function fitFov() { camera.fov = camera.aspect < 1 ? 78 : 66; camera.updateProjectionMatrix(); }

/* ------------------------------------------------------------------ */
/* input: drag-look, joystick, tap-to-walk, keyboard                   */
/* ------------------------------------------------------------------ */
const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; });
addEventListener('keyup', e => { keys[e.code] = false; });
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const joyEl = document.getElementById('joy'), joyKnob = joyEl.firstElementChild;
const pointers = new Map();
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
const tapring = document.getElementById('tapring');
const hint = document.getElementById('hint');
function hideHint() { hint.classList.add('off'); }
setTimeout(hideHint, 6000);

canvas.addEventListener('pointerdown', e => {
  if (mode !== 'walk') return;
  canvas.setPointerCapture(e.pointerId);
  const p = { id: e.pointerId, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: 0, joy: false };
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.35 && joy.id === null) {
    p.joy = true; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0;
    joyEl.style.display = 'block'; joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px'; joyKnob.style.transform = '';
  }
  pointers.set(e.pointerId, p); hideHint();
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId); if (!p || mode !== 'walk') return;
  const dx = e.clientX - p.lx, dy = e.clientY - p.ly; p.lx = e.clientX; p.ly = e.clientY;
  p.moved += Math.abs(dx) + Math.abs(dy);
  if (p.joy) {
    let jx = e.clientX - joy.ox, jy = e.clientY - joy.oy; const l = Math.hypot(jx, jy), m = 46;
    if (l > m) { jx *= m / l; jy *= m / l; }
    joy.x = jx / m; joy.y = jy / m; joyKnob.style.transform = `translate(${jx}px,${jy}px)`;
  } else {
    const k = e.pointerType === 'touch' ? 0.0055 : 0.0038;
    yaw += dx * k; pitch += dy * k;   // drag the world: natural on touch
    pitch = Math.max(-1.25, Math.min(1.1, pitch));
    glide = null;
  }
});
function endPointer(e) {
  const p = pointers.get(e.pointerId); if (!p) return; pointers.delete(e.pointerId);
  if (p.joy) { joy.id = null; joy.x = joy.y = 0; joyEl.style.display = 'none'; if (p.moved > 8) return; }
  if (p.moved < 9 && performance.now() - p.t < 400) tapWalk(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); if (joy.id === e.pointerId) { joy.id = null; joy.x = joy.y = 0; joyEl.style.display = 'none'; } });

function tapWalk(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -cy / innerHeight * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects([...walkSurfaces, ...world.children.filter(o => o.isMesh && !walkSurfaces.includes(o))], false)[0];
  if (!hit || !walkSurfaces.includes(hit.object)) return;
  walkTarget = new THREE.Vector2(hit.point.x, hit.point.z); glide = null;
  tapring.style.left = cx + 'px'; tapring.style.top = cy + 'px';
  tapring.classList.remove('go'); void tapring.offsetWidth; tapring.classList.add('go');
}

/* minimap */
const mm = document.getElementById('minimap'), mctx = mm.getContext('2d');
const MMB = { x0: 236, y0: 210, x1: 1022, y1: 772 };
function drawMinimap() {
  const dpr = Math.min(devicePixelRatio, 2); const W = mm.clientWidth, Hh = mm.clientHeight;
  if (mm.width !== W * dpr) { mm.width = W * dpr; mm.height = Hh * dpr; }
  const sc = Math.min(W / (MMB.x1 - MMB.x0), Hh / (MMB.y1 - MMB.y0)) * 0.9;
  const ox = (W - (MMB.x1 - MMB.x0) * sc) / 2, oy = (Hh - (MMB.y1 - MMB.y0) * sc) / 2;
  const P = (x, z) => [ox + (x * S + OX - MMB.x0) * sc, oy + (z * S + OY - MMB.y0) * sc];
  mctx.setTransform(dpr, 0, 0, dpr, 0, 0); mctx.clearRect(0, 0, W, Hh);
  mctx.fillStyle = 'rgba(43,40,36,.82)';
  for (const c of colliders) { mctx.beginPath(); c.pts.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? mctx.lineTo(a, b) : mctx.moveTo(a, b); }); mctx.closePath(); mctx.fill(); }
  const [px, py] = P(player.x, player.y);
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), ang = Math.atan2(fz, fx);
  const grd = mctx.createRadialGradient(px, py, 0, px, py, 26); grd.addColorStop(0, 'rgba(201,150,80,.55)'); grd.addColorStop(1, 'rgba(201,150,80,0)');
  mctx.fillStyle = grd; mctx.beginPath(); mctx.moveTo(px, py); mctx.arc(px, py, 26, ang - 0.6, ang + 0.6); mctx.closePath(); mctx.fill();
  mctx.fillStyle = '#c08a45'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(px, py, 4, 0, 7); mctx.fill(); mctx.stroke();
  // north
  const nx = W - 14, ny = 14; mctx.strokeStyle = 'rgba(43,40,36,.7)'; mctx.lineWidth = 1.2;
  mctx.beginPath(); mctx.moveTo(nx - NORTH.x * 8, ny - NORTH.y * 8); mctx.lineTo(nx + NORTH.x * 8, ny + NORTH.y * 8); mctx.stroke();
  mctx.fillStyle = 'rgba(43,40,36,.85)'; mctx.font = '600 8px system-ui'; mctx.textAlign = 'center'; mctx.fillText('Β', nx + NORTH.x * 8 - 8, ny + NORTH.y * 8 + 2);
  mm._P = { sc, ox, oy };
}
mm.addEventListener('pointerup', e => {
  const r = mm.getBoundingClientRect(); const { sc, ox, oy } = mm._P || {}; if (!sc) return;
  const x = ((e.clientX - r.left - ox) / sc + MMB.x0 - OX) / S, z = ((e.clientY - r.top - oy) / sc + MMB.y0 - OY) / S;
  const p = resolve(new THREE.Vector2(x, z));
  fadeTo(() => { player.copy(p); walkTarget = null; });
});

/* sun UI */
const sunPanel = document.getElementById('sunpanel');
document.getElementById('sunToggle').onclick = () => { sunPanel.hidden = !sunPanel.hidden; };
const hourIn = document.getElementById('hour');
hourIn.oninput = () => { state.hour = +hourIn.value; playing = false; playBtn.textContent = '▶ Μέρα'; updateSun(); };
document.querySelectorAll('.seasons button').forEach(b => b.onclick = () => {
  state.day = b.dataset.day; document.querySelectorAll('.seasons button').forEach(x => x.classList.toggle('on', x === b)); updateSun();
});
document.getElementById('lampToggle').onclick = () => { state.lampsMode = 'manual'; state.lampsOn = !state.lampsOn; applyLamps(); };
let playing = false; const playBtn = document.getElementById('play');
playBtn.onclick = () => { playing = !playing; playBtn.textContent = playing ? '❚❚ Παύση' : '▶ Μέρα'; if (playing && state.hour > 20.5) state.hour = 6; };

/* ------------------------------------------------------------------ */
/* loop                                                                */
/* ------------------------------------------------------------------ */
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight;
  if (mode === 'walk') fitFov(); camera.updateProjectionMatrix();
});
camera.aspect = innerWidth / innerHeight; fitFov();
goRoom(ROOMS[0], true);
setMode('model');
window.app = { goRoom, ROOMS, state, updateSun, setMode, player, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, set pitch(v) { pitch = v; } };
updateSun();

/* ------------------------------------------------------------------ */
/* high-quality pipeline: MSAA + ambient occlusion + tone mapping      */
/* ------------------------------------------------------------------ */
const rt = new THREE.WebGLRenderTarget(innerWidth * pixelRatio, innerHeight * pixelRatio, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.output = GTAOPass.OUTPUT.Default;
gtao.blendIntensity = 0.9;
gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
{ // glass and sky must not darken the occlusion buffer
  const orig = gtao.render.bind(gtao);
  gtao.render = (...a) => { for (const g of glassMeshes) g.visible = false; sky.visible = false; orig(...a); for (const g of glassMeshes) g.visible = true; sky.visible = true; };
}
composer.addPass(gtao);
composer.addPass(new OutputPass());
// adaptive quality: keep native resolution unless the frame rate really drops
const perf = { frames: 0, t: 0, checks: 0 };
function adaptQuality(dt) {
  if (perf.checks > 6) return;
  perf.frames++; perf.t += dt;
  if (perf.t < 2) return;
  const fps = perf.frames / perf.t; perf.frames = 0; perf.t = 0; perf.checks++;
  if (fps < 34) {
    if (pixelRatio > 1.6) pixelRatio = Math.max(1.5, pixelRatio * 0.8);
    else if (gtao.enabled) gtao.enabled = false;
    else return;
    renderer.setPixelRatio(pixelRatio); composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight);
  }
}

const clock = new THREE.Clock();
const v3 = new THREE.Vector3();
let mmTick = 0, activeRoom = -1;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (playing) { state.hour += dt * 0.6; if (state.hour >= 20.8) { playing = false; playBtn.textContent = '▶ Μέρα'; } hourIn.value = state.hour; updateSun(); }
  if (mode === 'walk') {
    // movement input
    let f = 0, s = 0;
    if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
    if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
    if (keys.ArrowLeft) yaw += dt * 1.8; if (keys.ArrowRight) yaw -= dt * 1.8;
    f -= joy.y; s += joy.x;
    const speed = (keys.ShiftLeft ? 2.6 : 1.45);
    if (f || s) { glide = null; walkTarget = null; }
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let vx = (fx * f + rx * s) * speed, vz = (fz * f + rz * s) * speed;
    if (walkTarget) {
      const dx = walkTarget.x - player.x, dz = walkTarget.y - player.y, d = Math.hypot(dx, dz);
      if (d < 0.08) walkTarget = null;
      else { const sp = Math.min(1.9, d * 2.2 + 0.4); vx = dx / d * sp; vz = dz / d * sp; }
    }
    if (glide) {
      glide.t = Math.min(1, glide.t + dt / 1.1); const e = glide.t < 0.5 ? 2 * glide.t ** 2 : 1 - (-2 * glide.t + 2) ** 2 / 2;
      player.lerpVectors(glide.from, glide.to, e); yaw = glide.fy + (glide.ty - glide.fy) * e;
      if (glide.look) pitch += (-0.05 - pitch) * 0.1;
      if (glide.t >= 1) glide = null;
    } else if (vx || vz) {
      const before = player.clone();
      player.x += vx * dt; player.y += vz * dt; resolve(player);
      if (walkTarget && player.distanceTo(before) < Math.hypot(vx, vz) * dt * 0.2) walkTarget = null;  // blocked
    }
    const bob = (vx || vz) && !glide ? Math.sin(performance.now() / 160) * 0.012 : 0;
    camera.position.set(player.x, EYE + bob, player.y);
    camera.rotation.set(pitch, yaw, 0);
    if (++mmTick % 2 === 0) drawMinimap();
    // which room are we in — highlight the chip
    const px = player.x * S + OX, py = player.y * S + OY;
    const order = [5, 4, 1, 0, 2, 3, 6, 7, 8];
    let best = -1; for (const i of order) { const a = ROOMS[i].area; if (px >= a[0] && px <= a[2] && py >= a[1] && py <= a[3]) { best = i; break; } }
    if (best !== activeRoom) { ROOMS.forEach((r, i) => r.chip.classList.toggle('on', i === best)); activeRoom = best; }
  } else {
    orbit.update();
    for (const r of ROOMS) {
      v3.set(mx(r.label[0]), 1.0, mz(r.label[1])).project(camera);
      r.tag.style.transform = `translate(${(v3.x + 1) / 2 * innerWidth}px,${(1 - v3.y) / 2 * innerHeight}px) translate(-50%,-50%)`;
      r.tag.style.opacity = v3.z < 1 ? 1 : 0;
    }
  }
  composer.render(dt);
  if (!document.hidden) adaptQuality(dt);
  requestAnimationFrame(frame);
}
renderer.compile(scene, camera);
requestAnimationFrame(() => { frame(); setTimeout(() => document.getElementById('loader').classList.add('done'), 250); });
