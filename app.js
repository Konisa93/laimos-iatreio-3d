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
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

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
// quality tier: phones render sharp but lean; desktops add ambient occlusion. Both adapt to the measured frame rate.
const forceHQ = /[?&]hq=1/.test(location.search);
const MAX_PR = Math.min(devicePixelRatio || 1, isTouch && !forceHQ ? 1.6 : 2);
let pixelRatio = MAX_PR;
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = isTouch && !forceHQ ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;            // static scene: re-render shadows only when the sun moves

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.28;

const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 600);   // tight depth range: no surface flicker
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
// real photographed textures (Poly Haven, CC0): light oak plank floor, polished white marble
const texLoader = new THREE.TextureLoader();
function photoTex(url, repeat, srgb = true) {
  const t = texLoader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const OAK_PHOTO_TILE = 1.7;   // the scan covers 1.7 x 1.7 m of floor
const oakPhotoTex = photoTex('textures/oak_floor.jpg?v=1', 1 / OAK_PHOTO_TILE);
const oakPhotoNor = photoTex('textures/oak_floor_nor.jpg?v=1', 1 / OAK_PHOTO_TILE, false);
const marbleTex = photoTex('textures/marble_white.jpg?v=1', 1);
// (older procedural oak, kept for reference) light natural oak planks — texture tile = 2.4 m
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
const bathTex = canvasTex(1024, (g, n) => {
  const r = rng(77), tw = n / 2, th = n;            // two 60 x 120 cm tiles per texture
  for (let i = 0; i < 2; i++) {
    const c = new THREE.Color('#d8c6a8').offsetHSL((r() - 0.5) * 0.01, (r() - 0.5) * 0.04, (r() - 0.5) * 0.05);
    g.fillStyle = '#' + c.getHexString(); g.fillRect(i * tw, 0, tw, th);
    for (let k = 0; k < 26; k++) {                  // soft diagonal veins, like honed travertine / limestone
      const x0 = i * tw + r() * tw, y0 = r() * th, a = 0.04 + r() * 0.1, ang = 1.2 + (r() - 0.5) * 0.5, len = 200 + r() * 500;
      g.strokeStyle = r() > 0.45 ? `rgba(168,142,108,${a})` : `rgba(248,240,226,${a + 0.04})`; g.lineWidth = 1 + r() * 7;
      g.beginPath(); g.moveTo(x0, y0);
      for (let t = 0; t < len; t += 24) g.lineTo(x0 + Math.cos(ang) * t + Math.sin(t * 0.02 + k) * 8, y0 + Math.sin(ang) * t);
      g.stroke();
    }
    for (let k = 0; k < 700; k++) { g.fillStyle = `rgba(140,118,92,${0.08 + r() * 0.18})`; g.beginPath(); g.ellipse(i * tw + r() * tw, r() * th, 0.8 + r() * 2.6, 0.5 + r() * 1.2, 0, 0, 7); g.fill(); }
  }
  g.fillStyle = 'rgba(236,226,210,.95)';           // 2 mm joints, slightly lighter than the stone
  g.fillRect(0, 0, n, 2.2); g.fillRect(0, 0, 2.2, n); g.fillRect(tw - 1.1, 0, 2.2, n);
}, { repeat: 1 / 1.2 });
const paverTex = stoneTex(5, '#d8d0c3', 'rgba(150,140,128,.7)', 0.6, 4, 0.07);
// travertine: warm beige with soft horizontal veins and small pores
const travTex = canvasTex(1024, (g, n) => {
  const r = rng(21); g.fillStyle = '#ddd0bc'; g.fillRect(0, 0, n, n);
  for (let k = 0; k < 70; k++) {
    const y = r() * n, a = 0.05 + r() * 0.12; g.strokeStyle = r() > 0.5 ? `rgba(176,150,118,${a})` : `rgba(246,238,224,${a})`;
    g.lineWidth = 2 + r() * 10; g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= n; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + k) * 6 + (r() - 0.5) * 3); g.stroke();
  }
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(150,128,100,${0.15 + r() * 0.25})`; g.beginPath(); g.ellipse(r() * n, r() * n, 1 + r() * 4, 0.6 + r() * 1.4, 0, 0, 7); g.fill(); }
}, { repeat: 1 / 1.2 });
// bouclé: tight loops as a bump map
const boucleTex = canvasTex(512, (g, n) => {
  const r = rng(33); g.fillStyle = '#808080'; g.fillRect(0, 0, n, n);
  for (let k = 0; k < 9000; k++) { const x = r() * n, y = r() * n, rr = 2 + r() * 3.5; g.strokeStyle = `rgba(255,255,255,${0.25 + r() * 0.35})`; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, rr, 0, 7); g.stroke(); g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.arc(x, y, rr * 0.45, 0, 7); g.fill(); }
}, { repeat: 1 / 0.12, srgb: false });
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
  wall: new THREE.MeshStandardMaterial({ color: 0xf0e9de, roughness: 0.93 }),
  cap: new THREE.MeshStandardMaterial({ color: 0x2c2a27, roughness: 0.9 }),
  ceiling: new THREE.MeshStandardMaterial({ color: 0xf6f3ee, roughness: 0.95 }),
  floor: new THREE.MeshStandardMaterial({ map: oakPhotoTex, normalMap: oakPhotoNor, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.45, envMapIntensity: 0.6 }),
  marble: new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.12, envMapIntensity: 1.0 }),
  bath: new THREE.MeshStandardMaterial({ map: bathTex, roughness: 0.35 }),
  paver: new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.85 }),
  oak: new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.55, color: 0xffffff }),
  oakDark: new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.6, color: 0xb59a7e }),
  fabric: new THREE.MeshStandardMaterial({ color: 0xebe4d8, roughness: 1 }),
  boucle: new THREE.MeshStandardMaterial({ color: 0xefe8dc, roughness: 1, bumpMap: boucleTex, bumpScale: 1.6 }),
  boucle2: new THREE.MeshStandardMaterial({ color: 0xe1d6c4, roughness: 1, bumpMap: boucleTex, bumpScale: 1.6 }),
  linen: new THREE.MeshStandardMaterial({ color: 0xd8cbb6, roughness: 1, bumpMap: boucleTex, bumpScale: 0.5 }),
  travertine: new THREE.MeshStandardMaterial({ map: travTex, roughness: 0.55 }),
  leatherTan: new THREE.MeshStandardMaterial({ color: 0xb8936a, roughness: 0.5 }),
  teak: new THREE.MeshStandardMaterial({ map: oakTex, color: 0xa47a52, roughness: 0.75 }),
  sheer: new THREE.MeshStandardMaterial({ color: 0xfbf8f2, roughness: 1, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false }),
  shadow: new THREE.MeshStandardMaterial({ color: 0x9c8f7e, roughness: 0.8 }),
  fabric2: new THREE.MeshStandardMaterial({ color: 0xdcd2c3, roughness: 1 }),
  leather: new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.55 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xe6dccd, roughness: 0.7 }),
  white: new THREE.MeshStandardMaterial({ color: 0xfbfaf8, roughness: 0.25 }),
  black: new THREE.MeshStandardMaterial({ color: 0x1d1c1b, roughness: 0.45, metalness: 0.4 }),
  frame: new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 0.5, metalness: 0.5 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb8925a, roughness: 0.3, metalness: 1 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xc2bcb2, roughness: 0.38, metalness: 0.55, envMapIntensity: 2.2 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xe6eef0, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 1.4, depthWrite: false, side: THREE.DoubleSide }),
  mirror: new THREE.MeshStandardMaterial({ color: 0xd2d7d7, roughness: 0.18, metalness: 0.35, emissive: 0x5c6061, envMapIntensity: 1.5 }),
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
planeFloor(R(587.0, 246.0, 762.8, 340.3), 0.012, M.bath, { walk: false });
planeFloor([[768.5, 268.8], [813.8, 268.8], [813.8, 413.4], [734.4, 413.4], [734.4, 346.0], [768.5, 346.0]], 0.012, M.bath, { walk: false });
prism(OUTLINE, -SLAB, -0.03, M.ext);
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
for (const b of [B3, B4]) { planeFloor(b, -0.02, M.paver); prism(b, -SLAB, -0.06, M.ext); }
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
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), M.boucle);
  m.position.set(mx(x), 0, mz(y)); m.castShadow = m.receiveShadow = true; world.add(m);
  addCollider(Array.from({ length: 10 }, (_, i) => [x + r * S * Math.cos(i / 10 * 6.283), y + r * S * Math.sin(i / 10 * 6.283)]));
}

// ---------------------------------------------------------------- real models (Poly Haven, CC0) and furniture rebuilt to the approved photos
const gltfLoader = new GLTFLoader();
const modelCache = {};
const loadModel = id => (modelCache[id] ||= gltfLoader.loadAsync(`models/${id}.glb?v=1`).then(g => g.scene));
function circleCollider(x, y, r) { const R0 = r * S, n = 12; addCollider(Array.from({ length: n }, (_, i) => [x + R0 * Math.cos(i / n * 6.283), y + R0 * Math.sin(i / n * 6.283)])); }
// place a model by plan point; size by height or by its longest side; yaw turns its front (+z) toward the plan direction
function model(id, x, y, { height, width, yaw = 0, z = 0, collide = 0, parent = world } = {}) {
  if (collide) circleCollider(x, y, collide);
  loadModel(id).then(src => {
    const o = src.clone(true);
    const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const k = height ? height / s.y : width ? width / Math.max(s.x, s.z) : 1;
    o.scale.setScalar(k); o.position.set(-c.x * k, -b.min.y * k, -c.z * k);
    const g = new THREE.Group(); g.add(o); g.rotation.y = yaw; g.position.set(mx(x), z, mz(y));
    o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    parent.add(g); renderer.shadowMap.needsUpdate = true;
  }).catch(e => console.warn('model', id, e));
}
const rbox = (x0, y0, x1, y1, b, t, mat, r = 0.05, opts = {}) => box(x0, y0, x1, y1, b, t, mat, { round: r, ...opts });

// ΓΡΑΦΕΙΟ — oak desk with a travertine top, brass lamp, chair, two bouclé armchairs, wardrobe wall, tall cabinet
rbox(386, 337, 473, 380, 0.0, 0.70, M.oak, 0.01);
rbox(384, 333, 475, 384, 0.70, 0.745, M.travertine, 0.012);
addCollider(R(384, 333, 475, 384));
box(416, 344, 448, 346.5, 0.8, 1.15, M.black); box(430, 346.5, 434, 352, 0.745, 0.82, M.black);
cyl(462, 345, 0.06, 0.06, 0.745, 0.755, M.brass); cyl(462, 345, 0.007, 0.007, 0.755, 1.1, M.brass, 8); cyl(462, 345, 0.03, 0.09, 1.1, 1.18, M.brass);
rbox(418, 306, 441, 330, 0.42, 0.5, M.leatherTan, 0.03); rbox(418, 302, 441, 308, 0.5, 1.05, M.leatherTan, 0.03);
cyl(429.5, 318, 0.025, 0.025, 0.1, 0.42, M.steel, 8); cyl(429.5, 318, 0.26, 0.26, 0.04, 0.07, M.steel, 5);
loungeChair(371, 410, 400, 360, 0.38, M.boucle); loungeChair(487, 410, 460, 360, 0.38, M.boucle);
box(426, 268, 581.4, 285.5, 0, 2.55, M.oak, { collide: true });
for (let x = 426 + 31; x < 581; x += 31) box(x - 0.3, 285.4, x + 0.3, 285.7, 0.05, 2.5, M.oakDark, { cast: false });
box(564.5, 343.6, 581.4, 446.4, 0, 2.1, M.oak, { collide: true });
model('potted_plant_02', 345, 300, { height: 1.4, yaw: 0.6, collide: 0.32 });
model('modern_ceiling_lamp_01', 430, 358, { height: 0.75, z: H - 0.75 });

// ΕΞΕΤΑΣΤΗΡΙΟ — upholstered couch on an oak plinth, stool, cabinet with a vase, plant
rbox(339, 511, 368, 607, 0.06, 0.46, M.oak, 0.02, { collide: true });
rbox(335, 507, 372, 611, 0.46, 0.6, M.leather, 0.05);
rbox(336, 508, 371, 531, 0.6, 0.67, M.leather, 0.04);
cyl(401, 584, 0.19, 0.19, 0.5, 0.58, M.boucle, 32); cyl(401, 584, 0.02, 0.02, 0.06, 0.5, M.brass, 8); cyl(401, 584, 0.2, 0.2, 0.0, 0.04, M.brass, 32);
rbox(326.3, 470, 345, 497, 0, 0.82, M.oak, 0.01, { collide: true }); rbox(326.3, 470, 345.5, 497.5, 0.82, 0.85, M.travertine, 0.008);
model('ceramic_vase_01', 336, 483, { height: 0.26, z: 0.85 });
model('potted_plant_02', 350, 642, { height: 1.35, yaw: 2.2, collide: 0.32 });

// ΑΝΑΜΟΝΗ — L-shaped bouclé sofa built from real cushions, travertine table, poufs, armchair, fluted TV cabinet
box(761, 530, 807, 704, 0, 0.12, M.oakDark); box(674, 659, 761, 704, 0, 0.12, M.oakDark);      // recessed plinth
rbox(758, 527, 810, 656, 0.12, 0.31, M.boucle2, 0.04); rbox(671, 656, 810, 707, 0.12, 0.31, M.boucle2, 0.04);   // upholstered base
for (const [y0, y1] of [[540, 597], [598, 655]]) rbox(759, y0, 797, y1, 0.31, 0.45, M.boucle, 0.06);         // seat cushions
for (const [x0, x1] of [[683, 739], [740, 796]]) rbox(x0, 657, x1, 695, 0.31, 0.45, M.boucle, 0.06);
rbox(759, 656, 797, 695, 0.31, 0.45, M.boucle, 0.06);                                                         // corner seat
for (const [y0, y1] of [[540, 597], [598, 655], [656, 707]]) rbox(797, y0, 810, y1, 0.31, 0.84, M.boucle, 0.07);  // back cushions
for (const [x0, x1] of [[683, 739], [740, 796]]) rbox(x0, 695, x1, 707, 0.31, 0.84, M.boucle, 0.07);
rbox(758, 527, 810, 540, 0.12, 0.62, M.boucle2, 0.06); rbox(671, 656, 683, 707, 0.12, 0.62, M.boucle2, 0.06);  // arms
for (const [x, y, yaw, m] of [[790, 563, Math.PI / 2, M.linen], [790, 618, Math.PI / 2, M.boucle2], [710, 688, 0, M.linen], [765, 688, 0, M.boucle2]]) {
  const p = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.44, 0.14, 4, 0.06), m);
  p.position.set(mx(x), 0.66, mz(y)); p.rotation.set(-0.28, yaw, 0, 'YXZ'); p.castShadow = p.receiveShadow = true; world.add(p);
}
addCollider(R(758, 527, 810, 707)); addCollider(R(671, 656, 810, 707));
cyl(710, 588, 0.2, 0.26, 0.0, 0.33, M.marble, 48); cyl(710, 588, 0.44, 0.44, 0.33, 0.39, M.marble, 64);   // round white marble table
circleCollider(710, 588, 0.46);
model('ceramic_vase_01', 702, 582, { height: 0.24, z: 0.39 });
pouf(636, 561); pouf(636, 603);
loungeChair(790, 497, 700, 560, 0.4, M.boucle);
model('modern_wooden_cabinet', 508, 586, { width: 1.7, yaw: Math.PI / 2 });                               // fluted TV cabinet
addCollider(R(497, 540, 522, 632));
box(496.4, 557, 498.5, 616, 0.98, 1.62, M.black);
box(498.5, 558.5, 498.7, 614.5, 1.0, 1.6, M.screen, { cast: false });
model('ceramic_vase_03', 509, 548, { height: 0.32, z: 0.62 });
model('potted_plant_01', 510, 515, { height: 1.15, collide: 0.34 });
model('modern_ceiling_lamp_01', 710, 588, { height: 0.8, z: H - 0.8 });

// ΥΠΟΔΟΧΗ — slatted oak counter with travertine top, chair, tall cabinetry behind
rbox(590, 415, 675, 449, 1.02, 1.07, M.travertine, 0.008);
box(592, 417, 673, 446, 0, 1.02, M.oakDark);
for (let x = 591; x < 675; x += 3.4) box(x, 446, x + 1.7, 449.5, 0.04, 1.0, M.oak, { cast: false });
box(592, 449.4, 673, 449.6, 0.02, 0.04, M.led, { cast: false });
box(592, 417, 673, 432, 0.74, 0.77, M.oak);
addCollider(R(590, 415, 675, 450));
box(620, 425, 646, 427, 1.07, 1.4, M.black); box(631, 427, 635, 431, 1.07, 1.12, M.black);
rbox(620, 390, 646, 412, 0.42, 0.5, M.leatherTan, 0.03); rbox(620, 386, 646, 392, 0.5, 0.95, M.leatherTan, 0.03);
cyl(633, 401, 0.025, 0.025, 0.1, 0.42, M.steel, 8); cyl(633, 401, 0.25, 0.25, 0.04, 0.07, M.steel, 5);
box(588, 346, 728.8, 364, 0, 0.9, M.oak, { collide: true });
box(588, 346, 728.8, 363, 0.9, 0.93, M.travertine);
box(588, 346, 728.8, 356, 1.5, 2.55, M.oak);
box(588, 356, 728.8, 356.3, 1.48, 1.5, M.led, { cast: false });
model('potted_plant_04', 662, 432, { height: 0.32, z: 1.07 });
model('modern_ceiling_lamp_01', 632, 425, { height: 0.7, z: H - 0.7 });

// wall-hung WC: rounded rimless bowl, slim seat, flush plate in the wall (faces +plan y)
function wallToilet(xc, yWall) {
  const d = 0.54, w = 0.36, cz = mz(yWall) + d / 2;
  const bowl = new THREE.Mesh(new RoundedBoxGeometry(w, 0.3, d, 6, 0.13), M.white);
  bowl.position.set(mx(xc), 0.27, cz); bowl.castShadow = bowl.receiveShadow = true; world.add(bowl);
  const seat = new THREE.Mesh(new RoundedBoxGeometry(w + 0.005, 0.035, d - 0.02, 4, 0.016), M.white);
  seat.position.set(mx(xc), 0.435, cz + 0.01); seat.castShadow = true; world.add(seat);
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.16, 0.015, 3, 0.006), M.brass);
  plate.position.set(mx(xc), 1.02, mz(yWall) + 0.008); world.add(plate);
  addCollider(R(xc - w / 2 * S, yWall, xc + w / 2 * S, yWall + d * S));
}

// stone tiles to 2.4 m on every bathroom wall
const tile = (poly) => prism(poly, 0.012, 2.4, M.bath);
tile([[587.0, 257.6], [629.6, 254.9], [629.6, 256.6], [588.7, 259.2], [588.7, 292.2], [587.0, 292.2]]);
tile([[629.6, 265.5], [658.0, 265.5], [658.0, 267.2], [629.6, 267.2]]);
tile(R(656.3, 253.1, 658.0, 265.5));
tile([[658.0, 253.1], [762.8, 246.6], [762.8, 248.3], [658.0, 254.8]]);
tile(R(761.1, 248.3, 762.8, 338.6));
tile(R(587.0, 338.6, 762.8, 340.3));
tile(R(587.0, 337.4, 588.7, 338.6));

// ΛΟΥΤΡΟ — floating oak vanity, travertine top, stone basin, brass tap, backlit mirror, WC, walk-in shower
rbox(650, 314, 717, 340, 0.45, 0.82, M.oak, 0.01, { collide: true });
box(650, 313.5, 717, 340, 0.82, 0.85, M.travertine);
rbox(670, 318, 697, 334, 0.85, 0.98, M.travertine, 0.025);
box(681.5, 333, 685.5, 339.7, 1.08, 1.1, M.brass); cyl(683.5, 339.2, 0.03, 0.03, 1.07, 1.11, M.brass, 24);
box(653, 340.0, 714, 340.25, 1.02, 1.98, M.led, { cast: false });
box(655, 339.6, 712, 340.2, 1.05, 1.95, M.mirror, { cast: false });
wallToilet(686.7, 252.6);
slab(723, 251, 723, 302, 0.012, 0.03, 2.0, M.glass); addCollider(R(721.5, 251, 724.5, 302));
box(722.3, 251, 723.7, 302, 0.03, 0.05, M.brass, { cast: false });                     // glass shoe
box(723, 290, 761, 291, 1.98, 2.0, M.brass);                                          // stabiliser bar to the wall
box(724, 250, 761, 300, 0.012, 0.03, M.travertine, { cast: false });                  // shower tray
box(725, 251.5, 760, 253, 0.03, 0.033, M.brass, { cast: false });                    // linear drain
cyl(745, 270, 0.13, 0.13, 2.04, 2.055, M.brass, 32); cyl(752, 270, 0.012, 0.012, 2.05, 2.2, M.brass, 8); box(745, 268.5, 761, 271.5, 2.05, 2.065, M.brass);
cyl(760.6, 278, 0.08, 0.08, 1.05, 1.17, M.brass, 32).rotation.z = Math.PI / 2;      // mixer plate on the wall
box(757, 276.5, 760, 279.5, 1.1, 1.12, M.brass);
box(758.4, 262, 761.1, 290, 1.25, 1.6, M.shadow, { cast: false });                    // tiled niche
box(598, 336.8, 640, 337.6, 1.0, 1.02, M.brass); box(598, 336.8, 640, 337.6, 1.2, 1.22, M.brass);   // towel rails
box(598, 335.2, 640, 336.8, 0.9, 1.19, M.linen, { cast: false });                     // folded towel

// WC — toilet under the shaft, small basin in the L
tile(R(768.5, 268.8, 813.8, 270.5));             // WC: back wall under the shaft
tile(R(768.5, 270.5, 770.2, 346.0));
tile(R(734.4, 346.0, 768.5, 347.7));
tile(R(734.4, 347.7, 736.1, 411.7));
tile(R(736.1, 411.7, 768.5, 413.4));
tile(R(814.9, 270.5, 816.6, 413.4));
wallToilet(793, 270.5);
rbox(734.4, 360, 750, 398, 0.76, 0.8, M.oak, 0.008, { collide: true });
cyl(742, 379, 0.15, 0.11, 0.8, 0.94, M.travertine, 40);
box(734.5, 377.5, 737.5, 380.5, 1.0, 1.02, M.brass);
box(734.5, 365, 735.2, 393, 1.05, 1.75, M.mirror, { cast: false });

// ΚΛΙΜΑΚΟΣΤΑΣΙΟ / lift lobby details
for (const s of [-1, 1]) box(915.5, 471.5 + s * 23, 916, 471.5 + s * 0.6, 0.0, 2.15, M.black, { cast: false });
box(914.2, 432.0, 915.0, 436.0, 1.05, 1.18, M.black, { cast: false });

// balconies — olive trees, planter, daybed
plant(268, 600, 1.35, 'olive', M.potDark);
plant(600, 702, 1.1, 'olive', M.pot);
model('potted_plant_01', 289, 286, { height: 1.0, collide: 0.3 });
box(300, 712, 320, 745, 0, 0.42, M.oak, { round: 0.02, collide: true });
box(430, 715, 488, 745, 0, 0.3, M.teak, { round: 0.02, collide: true });
rbox(436, 717, 482, 743, 0.3, 0.42, M.linen, 0.04);

// sheer linen curtains on every glazed opening, gathered at both sides
function curtain(ax, ay, bx, by, inset) {
  const A = new THREE.Vector2(mx(ax), mz(ay)), B = new THREE.Vector2(mx(bx), mz(by)), L = A.distanceTo(B);
  const g = new THREE.PlaneGeometry(L, H - 0.06, Math.max(8, Math.round(L / 0.02)), 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + L / 2; p.setZ(i, Math.sin(u / 0.075 * Math.PI) * 0.03); }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, M.sheer);
  m.position.set((A.x + B.x) / 2, (H - 0.06) / 2 + 0.03, (A.y + B.y) / 2);
  m.rotation.y = Math.atan2(-(B.y - A.y), B.x - A.x); world.add(m);
  const t = new THREE.Mesh(new THREE.BoxGeometry(L + 0.1, 0.02, 0.03), M.white); t.position.set(m.position.x, H - 0.02, m.position.z); t.rotation.y = m.rotation.y; world.add(t);
}
for (const [ax, ay, bx, by] of [
  [333, 300, 333, 322], [333, 375, 333, 397],         // office → balcony 4
  [390, 659, 412, 659], [459, 659, 483, 659],         // exam → balcony 3
  [527, 659, 549, 659], [596, 659, 619, 659],         // waiting → balcony 3
  [690, 709, 713, 709], [758, 709, 781, 709],         // bay window
]) curtain(ax, ay, bx, by);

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
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0 + r() * 0.45, 3), M.street);
      c.position.set(x + (r() - 0.5) * 1.0, FLOOR_Y + 3.0 + r() * 0.7, z + (r() - 0.5) * 1.0); c.castShadow = true; streetTrees.add(c);
    }
  }
}

/* ------------------------------------------------------------------ */
/* sun + sky — real solar position for Μαρούσι                         */
/* ------------------------------------------------------------------ */
const sky = new Sky(); sky.scale.setScalar(560); scene.add(sky);
const skyU = sky.material.uniforms;
skyU.turbidity.value = 3.2; skyU.rayleigh.value = 1.1; skyU.mieCoefficient.value = 0.004; skyU.mieDirectionalG.value = 0.82;

const hemi = new THREE.HemisphereLight(0xe3ebf3, 0xc2a888, 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
const CENTER = new THREE.Vector3(mx(640), 0, mz(500));
sun.target.position.copy(CENTER); scene.add(sun, sun.target);
sun.castShadow = true;
const SM = isTouch && !forceHQ ? 2048 : 4096;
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
  sun.intensity = el > 0 ? 9.5 * Math.min(1, e * 3.2) : 0;
  sun.visible = el > -0.01;
  hemi.intensity = 0.1 + 0.58 * Math.min(1, Math.max(0, (el + 0.1) * 2.6));
  scene.environmentIntensity = 0.05 + 0.3 * Math.min(1, Math.max(0, (el + 0.1) * 2.6));
  renderer.toneMappingExposure = el > 0.05 ? 1.1 : 1.1 + (0.05 - el) * 2.2;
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
  for (const L of lamps) { L.intensity = L.userData.base; L.visible = state.lampsOn; }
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
/* rooms + net areas measured on the drawing's inner wall faces        */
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
const AREA_POLY = {
  office: [[326.3, 276.5], [426.4, 270.5], [426.1, 267.7], [581.4, 258.0], [581.4, 446.4], [326.3, 446.4]],
  exam: [[326.3, 452.2], [490.7, 452.2], [490.7, 666.2], [331.9, 666.2], [331.9, 584.2], [326.3, 584.2]],
  bath: [[587, 257.6], [629.6, 254.9], [629.6, 265.5], [658, 265.5], [658, 253.1], [762.8, 246.6], [762.8, 340.3], [587, 340.3]],
  wc: [[768.5, 268.8], [813.8, 268.8], [813.8, 342], [816.6, 342], [816.6, 413.4], [734.4, 413.4], [734.4, 346], [768.5, 346]],
  waiting: [[587, 346], [728.8, 346], [728.8, 419], [816.6, 419], [816.6, 583.8], [813.8, 583.8], [813.8, 711.6], [658, 711.6], [658, 666.2], [496.3, 666.2], [496.3, 452.2], [587, 452.2]],
  b3: [[252.6, 566.8], [306.4, 566.8], [306.4, 657.8], [295.1, 657.8], [295.1, 703.2], [337.6, 703.2], [337.6, 686.2], [615.4, 686.2], [615.4, 757], [252.6, 757]],
  b4: [[272.4, 271.7], [306.4, 269.5], [306.4, 397], [272.4, 397]],
};
const areaOf = p => { let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += (p[j][0] + p[i][0]) * (p[j][1] - p[i][1]); return Math.abs(a / 2) / (S * S); };
const AREA = Object.fromEntries(Object.entries(AREA_POLY).map(([k, p]) => [k, areaOf(p)]));
const NET = AREA.office + AREA.exam + AREA.bath + AREA.wc + AREA.waiting;
const fmtA = a => '≈ ' + a.toFixed(1).replace('.', ',') + ' m²';

/* ------------------------------------------------------------------ */
/* view state — targets (yaw/pitch) and smoothed camera (cyaw/cpitch)   */
/* ------------------------------------------------------------------ */
const EYE = 1.62;
const player = new THREE.Vector2(mx(600), mz(500));
const vel = new THREE.Vector2();
let yaw = 0, pitch = -0.04, cyaw = 0, cpitch = -0.04, yawVel = 0, pitchVel = 0;
const wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
function snapView() { cyaw = yaw; cpitch = pitch; yawVel = pitchVel = 0; vel.set(0, 0); }
function lookAtPlan(x, y) { const dx = mx(x) - player.x, dz = mz(y) - player.y; yaw = cyaw + wrapPi(Math.atan2(-dx, -dz) - cyaw); pitch = -0.05; }
const UP = new THREE.Vector3(0, 1, 0), _m4 = new THREE.Matrix4();
const quatLook = (pos, tgt) => new THREE.Quaternion().setFromRotationMatrix(_m4.lookAt(pos, tgt, UP));
const eyePos = () => new THREE.Vector3(player.x, EYE, player.y);
const eyeQuat = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(cpitch, cyaw, 0, 'YXZ'));

const fader = document.getElementById('fader');
function fadeTo(fn) {
  fader.classList.add('on');
  setTimeout(() => { fn(); requestAnimationFrame(() => requestAnimationFrame(() => fader.classList.remove('on'))); }, 320);
}
let walkTarget = null;
function goRoom(r, instant) {
  hideHint();
  const tgt = new THREE.Vector2(mx(r.at[0]), mz(r.at[1]));
  const place = () => { player.copy(tgt); lookAtPlan(...r.look); snapView(); walkTarget = null; };
  if (mode === 'tour') stopTour(false);
  if (mode !== 'walk' || instant) { place(); if (mode !== 'walk') setMode('walk'); return; }
  fadeTo(place);
}

const roomsNav = document.getElementById('rooms');
const labelsEl = document.getElementById('labels');
ROOMS.forEach(r => {
  const b = document.createElement('button'); b.textContent = r.chipName;
  b.onclick = () => goRoom(r); roomsNav.appendChild(b); r.chip = b;
  const l = document.createElement('button'); l.textContent = r.name; l.onclick = () => goRoom(r); labelsEl.appendChild(l); r.tag = l;
});

/* ------------------------------------------------------------------ */
/* camera flights between model view and eye level                     */
/* ------------------------------------------------------------------ */
let camFly = null;
function flyTo(pos, quat, fov, dur, dir, onDone) {
  const fp = camera.position.clone();
  const ctrl = dir === 'down' ? pos.clone().add(new THREE.Vector3(0, 6, 0)) : fp.clone().add(new THREE.Vector3(0, 6, 0));
  camFly = { fp, fq: camera.quaternion.clone(), ff: camera.fov, pos, quat, fov, ctrl, t: 0, dur, onDone };
}
function updateFly(dt) {
  const f = camFly; f.t = Math.min(1, f.t + dt / f.dur); const e = ease(f.t), u = 1 - e;
  camera.position.set(0, 0, 0).addScaledVector(f.fp, u * u).addScaledVector(f.ctrl, 2 * u * e).addScaledVector(f.pos, e * e);
  camera.quaternion.slerpQuaternions(f.fq, f.quat, e);
  camera.fov = f.ff + (f.fov - f.ff) * e; camera.updateProjectionMatrix();
  if (f.t >= 1) { camFly = null; f.onDone && f.onDone(); }
}

/* ------------------------------------------------------------------ */
/* modes: walk / model / tour                                          */
/* ------------------------------------------------------------------ */
let mode = 'model';
const orbit = new OrbitControls(camera, canvas);
orbit.enabled = false; orbit.enableDamping = true; orbit.dampingFactor = 0.06; orbit.rotateSpeed = 0.7;
orbit.target.set(mx(640), 0.6, mz(490));
orbit.minDistance = 6; orbit.maxDistance = 70; orbit.maxPolarAngle = THREE.MathUtils.degToRad(82);
orbit.autoRotateSpeed = 0.5;
orbit.addEventListener('start', () => { orbit.autoRotate = false; });
const modelHome = () => { const k = camera.aspect < 1 ? 1.95 : 1; return new THREE.Vector3(mx(640) - 7.5 * k, 15.5 * k, mz(490) + 13.5 * k); };
let savedOrbit = null, walkHintShown = false;
const walkFov = () => camera.aspect < 1 ? 76 : 64;
function markMode(m) {
  document.body.classList.toggle('model', m === 'model');
  document.body.classList.toggle('touring', m === 'tour');
  document.querySelectorAll('.mode button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
}
function setMode(m, { instant = false } = {}) {
  if (m === mode && !instant) return;
  const prev = mode; mode = m; markMode(m); orbit.enabled = false;
  if (m === 'model') {
    const pos = savedOrbit || modelHome(); const q = quatLook(pos, orbit.target);
    const done = () => { camera.position.copy(pos); camera.fov = 38; camera.updateProjectionMatrix(); orbit.update(); orbit.enabled = true; };
    if (instant) { camera.quaternion.copy(q); done(); return; }
    flyTo(pos, q, 38, prev === 'walk' ? 1.9 : 1.2, 'up', done);
  } else if (m === 'walk') {
    if (prev === 'model') savedOrbit = camera.position.clone();
    snapView();
    flyTo(eyePos(), eyeQuat(), walkFov(), prev === 'model' ? 2.1 : 1.2, 'down', () => {
      if (!walkHintShown) {
        walkHintShown = true;
        hint.textContent = isTouch ? 'Σύρετε για να κοιτάξετε · Χειριστήριο κάτω αριστερά · Πατήστε στο δάπεδο για να πάτε εκεί'
          : 'Σύρετε για να κοιτάξετε · W A S D για κίνηση · Κλικ στο δάπεδο για να πάτε εκεί';
        showHint(5500);
      }
    });
  }
}
document.querySelectorAll('.mode button').forEach(b => b.onclick = () => { if (mode === 'tour') stopTour(false); setMode(b.dataset.mode); });

/* ------------------------------------------------------------------ */
/* input: drag-look with inertia, joystick, tap-to-walk, keyboard      */
/* ------------------------------------------------------------------ */
const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Space' && mode === 'tour') { tourPause(!tour.paused); e.preventDefault(); } if (e.code === 'Escape' && mode === 'tour') stopTour(true); });
addEventListener('keyup', e => { keys[e.code] = false; });
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const joyEl = document.getElementById('joy'), joyKnob = joyEl.firstElementChild;
const pointers = new Map();
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
const tapring = document.getElementById('tapring');
const hint = document.getElementById('hint');
let hintTimer = 0;
function hideHint() { hint.classList.add('off'); }
function showHint(ms) { hint.classList.remove('off'); clearTimeout(hintTimer); hintTimer = setTimeout(hideHint, ms); }

canvas.addEventListener('pointerdown', e => {
  if (mode === 'tour') { pointers.set(e.pointerId, { t: performance.now(), moved: 0, lx: e.clientX, ly: e.clientY, tour: true }); return; }
  if (mode !== 'walk' || camFly) return;
  canvas.setPointerCapture(e.pointerId);
  const p = { id: e.pointerId, lx: e.clientX, ly: e.clientY, t: performance.now(), lt: performance.now(), moved: 0, joy: false, vy: 0, vp: 0 };
  if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.35 && joy.id === null) {
    p.joy = true; joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0;
    joyEl.style.display = 'block'; joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px'; joyKnob.style.transform = '';
  }
  yawVel = pitchVel = 0;
  pointers.set(e.pointerId, p); hideHint();
});
canvas.addEventListener('pointermove', e => {
  const p = pointers.get(e.pointerId); if (!p || p.tour || mode !== 'walk') return;
  const dx = e.clientX - p.lx, dy = e.clientY - p.ly; p.lx = e.clientX; p.ly = e.clientY;
  p.moved += Math.abs(dx) + Math.abs(dy);
  if (p.joy) {
    let jx = e.clientX - joy.ox, jy = e.clientY - joy.oy; const l = Math.hypot(jx, jy), m = 46;
    if (l > m) { jx *= m / l; jy *= m / l; }
    joy.x = jx / m; joy.y = jy / m; joyKnob.style.transform = `translate(${jx}px,${jy}px)`;
  } else {
    const k = e.pointerType === 'touch' ? 0.0052 : 0.0034;
    const now = performance.now(), dts = Math.max(8, now - p.lt) / 1000; p.lt = now;
    yaw += dx * k; pitch = Math.max(-1.2, Math.min(1.05, pitch + dy * k));
    p.vy = p.vy * 0.6 + (dx * k / dts) * 0.4; p.vp = p.vp * 0.6 + (dy * k / dts) * 0.4;
  }
});
function endPointer(e) {
  const p = pointers.get(e.pointerId); if (!p) return; pointers.delete(e.pointerId);
  if (p.tour) { if (p.moved < 9 && performance.now() - p.t < 400) tourPause(!tour.paused); return; }
  if (p.joy) { joy.id = null; joy.x = joy.y = 0; joyEl.style.display = 'none'; if (p.moved > 8) return; }
  if (!p.joy && performance.now() - p.lt < 60) { yawVel = THREE.MathUtils.clamp(p.vy, -4, 4); pitchVel = THREE.MathUtils.clamp(p.vp, -3, 3); }
  if (p.moved < 9 && performance.now() - p.t < 400) tapWalk(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); if (joy.id === e.pointerId) { joy.id = null; joy.x = joy.y = 0; joyEl.style.display = 'none'; } });

function tapWalk(cx, cy) {
  ndc.set(cx / innerWidth * 2 - 1, -cy / innerHeight * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(world.children.filter(o => o.isMesh), false)[0];
  if (!hit || !walkSurfaces.includes(hit.object)) return;
  walkTarget = new THREE.Vector2(hit.point.x, hit.point.z);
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
  const fx = -Math.sin(cyaw), fz = -Math.cos(cyaw), ang = Math.atan2(fz, fx);
  const grd = mctx.createRadialGradient(px, py, 0, px, py, 26); grd.addColorStop(0, 'rgba(201,150,80,.55)'); grd.addColorStop(1, 'rgba(201,150,80,0)');
  mctx.fillStyle = grd; mctx.beginPath(); mctx.moveTo(px, py); mctx.arc(px, py, 26, ang - 0.6, ang + 0.6); mctx.closePath(); mctx.fill();
  mctx.fillStyle = '#c08a45'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5; mctx.beginPath(); mctx.arc(px, py, 4, 0, 7); mctx.fill(); mctx.stroke();
  const nx = W - 14, ny = 14; mctx.strokeStyle = 'rgba(43,40,36,.7)'; mctx.lineWidth = 1.2;
  mctx.beginPath(); mctx.moveTo(nx - NORTH.x * 8, ny - NORTH.y * 8); mctx.lineTo(nx + NORTH.x * 8, ny + NORTH.y * 8); mctx.stroke();
  mctx.fillStyle = 'rgba(43,40,36,.85)'; mctx.font = '600 8px system-ui'; mctx.textAlign = 'center'; mctx.fillText('Β', nx + NORTH.x * 8 - 8, ny + NORTH.y * 8 + 2);
  mm._P = { sc, ox, oy };
}
mm.addEventListener('pointerup', e => {
  const r = mm.getBoundingClientRect(); const { sc, ox, oy } = mm._P || {}; if (!sc) return;
  const x = ((e.clientX - r.left - ox) / sc + MMB.x0 - OX) / S, z = ((e.clientY - r.top - oy) / sc + MMB.y0 - OY) / S;
  const p = resolve(new THREE.Vector2(x, z));
  fadeTo(() => { player.copy(p); snapView(); walkTarget = null; });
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
/* the presentation: a scripted camera through the plan                */
/* ------------------------------------------------------------------ */
const E = 1.55;
const SHOTS = [
  { type: 'orbit', dur: 3.5, blend: 1.5, a: [-70, -38], e: [50, 44], d: [29, 22.5], card: 'title', easeIn: true },
  { type: 'path', dur: 3, blend: 1.5, pts: [[640, 612, 9], [622, 612, 4.4], [600, 615, E]], look: [[700, 600, 0], [735, 622, 0.5], [770, 652, 0.95]], cap: null, easeOut: true },
  { type: 'path', dur: 3.5, pts: [[600, 615, E], [592, 580, E], [604, 545, E]], look: [[770, 652, 0.95], [745, 560, 1.0], [640, 432, 1.15]], cap: { k: '01', t: 'Αναμονή · Υποδοχή', s: 'Γωνιακός καναπές στο έρκερ, πάγκος υποδοχής από δρυ', a: AREA.waiting } },
  { type: 'path', dur: 3, pts: [[604, 545, E], [560, 490, E], [530, 462, E], [526, 425, E], [520, 397, E]], look: [[640, 432, 1.15], [540, 465, 1.5], [526, 410, 1.5], [440, 345, 1.3], [355, 350, 1.25]], cap: null },
  { type: 'path', dur: 3.5, pts: [[520, 397, E], [526, 352, E], [536, 314, E]], look: [[355, 350, 1.25], [340, 335, 1.2], [345, 380, 1.0]], cap: { k: '02', t: 'Γραφείο', s: 'Έξοδος στον εξώστη 4 · ιδιωτικό λουτρό', a: AREA.office } },
  { type: 'path', dur: 3, pts: [[536, 314, E], [545, 362, E], [530, 410, E], [526, 452, E], [515, 482, E], [485, 484, E], [455, 505, E], [440, 522, E]], look: [[420, 380, 1.3], [528, 440, 1.4], [526, 470, 1.4], [500, 490, 1.4], [460, 495, 1.3], [400, 540, 1.1], [356, 590, 1.0]], cap: null },
  { type: 'path', dur: 3, pts: [[440, 522, E], [470, 548, E], [472, 600, E]], look: [[356, 590, 1.0], [352, 566, 0.9], [420, 692, 1.1]], cap: { k: '03', t: 'Εξεταστήριο', s: 'Συρόμενη επικοινωνία με το γραφείο · έξοδος στον εξώστη', a: AREA.exam } },
  { type: 'path', dur: 2.5, pts: [[472, 600, E], [462, 645, E], [462, 690, E], [498, 715, E], [540, 738, E]], look: [[460, 692, 1.3], [462, 742, 1.2], [480, 830, 1.0], [400, 780, 1.1], [300, 690, 1.3]], cap: null },
  { type: 'path', dur: 2.5, pts: [[540, 738, E], [585, 742, E]], look: [[300, 690, 1.3], [250, 790, 1.05]], cap: { k: '04', t: 'Εξώστης 3', s: 'Περιμετρικός εξώστης με γυάλινο κιγκλίδωμα', a: AREA.b3 }, dipOut: true },
  { type: 'orbit', dur: 2.5, a: [18, 45], e: [50, 43], d: [20, 24], cap: null, card: 'end', easeOut: true },
];
const TOUR_LEN = SHOTS.reduce((s, x) => s + x.dur, 0);
SHOTS.forEach(sh => {
  if (sh.type !== 'path') return;
  const v = ([x, y, h]) => new THREE.Vector3(mx(x), h, mz(y));
  sh.pc = new THREE.CatmullRomCurve3(sh.pts.map(v), false, 'centripetal');
  sh.lc = new THREE.CatmullRomCurve3(sh.look.map(v), false, 'centripetal');
});
const ORBIT_T = new THREE.Vector3(mx(640), 0.6, mz(490));
function shotPose(sh, t) {
  let u = t;
  if (sh.easeIn && sh.easeOut) u = ease(t); else if (sh.easeIn) u = t * t * (3 - 2 * t) * 0.5 + t * 0.5; else if (sh.easeOut) u = 1 - (1 - t) ** 2;
  if (sh.type === 'orbit') {
    const k = camera.aspect < 1 ? 1.7 : 1;
    const a = THREE.MathUtils.degToRad(sh.a[0] + (sh.a[1] - sh.a[0]) * u), el = THREE.MathUtils.degToRad(sh.e[0] + (sh.e[1] - sh.e[0]) * u), d = (sh.d[0] + (sh.d[1] - sh.d[0]) * u) * k;
    const pos = new THREE.Vector3(Math.sin(a) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(a) * Math.cos(el) * d).add(ORBIT_T);
    return { pos, quat: quatLook(pos, ORBIT_T), fov: 38 };
  }
  const pos = sh.pc.getPointAt(u), tgt = sh.lc.getPointAt(u);
  return { pos, quat: quatLook(pos, tgt), fov: camera.aspect < 1 ? 74 : 60 };
}
const tour = { i: 0, t: 0, el: 0, paused: false, from: null };
const tourHud = document.getElementById('tourHud'), capEl = document.getElementById('caption');
const capK = document.getElementById('capK'), capT = document.getElementById('capT'), capS = document.getElementById('capS'), capA = document.getElementById('capA');
const tProg = document.getElementById('tProg'), tPause = document.getElementById('tPause');
function setCaption(c) {
  if (c === undefined) return;
  capEl.classList.remove('in');
  if (!c) return;
  setTimeout(() => {
    capK.textContent = c.k; capT.textContent = c.t; capS.textContent = c.s; capA.textContent = c.a ? fmtA(c.a) : '';
    capEl.classList.add('in');
  }, 380);
}
function enterShot(i) {
  tour.i = i; tour.t = 0;
  const sh = SHOTS[i];
  tour.from = sh.blend ? { pos: camera.position.clone(), quat: camera.quaternion.clone(), fov: camera.fov } : null;
  setCaption(sh.cap);
  if (sh.card === 'title') showCard('title'); else if (sh.card === 'end') setTimeout(() => showCard('end'), 500); else hideCard();
  fader.classList.remove('on');
}
function startTour() {
  hideCard(true); hideHint(); sunPanel.hidden = true;
  if (mode === 'walk') savedOrbit = null;
  orbit.enabled = false; orbit.autoRotate = false; camFly = null;
  mode = 'tour'; markMode('tour');
  // make sure there is daylight to show
  const [y, m, d] = dayParts(); const hh = Math.floor(state.hour);
  if (solar(new Date(Date.UTC(y, m, d, hh - athensOffset(y, m, d), (state.hour - hh) * 60))).el < 0.12) { state.hour = 9.5; hourIn.value = 9.5; updateSun(); }
  tour.el = 0; tourPause(false);
  enterShot(0);
}
function tourPause(p) {
  tour.paused = p; tPause.textContent = p ? '▶' : '❚❚'; tPause.setAttribute('aria-label', p ? 'Συνέχεια' : 'Παύση');
  tourHud.classList.toggle('paused', p);
}
function stopTour(toModel = true) {
  if (mode !== 'tour') return;
  capEl.classList.remove('in'); fader.classList.remove('on');
  mode = 'none';
  if (toModel) { savedOrbit = camera.position.y > 5 ? camera.position.clone() : null; setMode('model'); }
}
function updateTour(dt) {
  const sh = SHOTS[tour.i];
  if (!tour.paused) { tour.t += dt; tour.el += dt; }
  const t = Math.min(1, tour.t / sh.dur);
  let { pos, quat, fov } = shotPose(sh, t);
  if (tour.from && sh.blend) {
    const b = Math.min(1, tour.t / sh.blend), e = ease(b);
    pos = tour.from.pos.clone().lerp(pos, e); quat = tour.from.quat.clone().slerp(quat, e); fov = tour.from.fov + (fov - tour.from.fov) * e;
  }
  camera.position.copy(pos); camera.quaternion.copy(quat);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (sh.card === 'title' && tour.t > sh.dur - 2.2) hideCard();
  if (sh.dipOut && tour.t > sh.dur - 0.45) fader.classList.add('on');
  tProg.style.transform = `scaleX(${Math.min(1, tour.el / TOUR_LEN)})`;
  if (tour.t >= sh.dur) {
    if (tour.i + 1 < SHOTS.length) enterShot(tour.i + 1);
    else { savedOrbit = camera.position.clone(); mode = 'none'; capEl.classList.remove('in'); setMode('model'); orbit.autoRotate = true; }
  }
}
tPause.onclick = () => tourPause(!tour.paused);
document.getElementById('tExit').onclick = () => { hideCard(); stopTour(true); };
document.getElementById('playTour').onclick = startTour;

/* cards: start / title / end */
const card = document.getElementById('card');
const cardPlay = document.getElementById('cardPlay'), cardExplore = document.getElementById('cardExplore');
function showCard(kind) {
  card.dataset.kind = kind; document.body.classList.toggle('carding', kind !== 'title');
  cardPlay.textContent = kind === 'end' ? '↻ Ξανά' : '▶ Παρουσίαση';
  cardExplore.textContent = kind === 'end' ? 'Ελεύθερη περιήγηση' : 'Εξερεύνηση'; card.hidden = false; requestAnimationFrame(() => card.classList.add('show')); }
function hideCard(now) { card.classList.remove('show'); document.body.classList.remove('carding'); if (now) card.hidden = true; else setTimeout(() => { if (!card.classList.contains('show')) card.hidden = true; }, 900); }
document.getElementById('cardMeta').textContent = `Καθαρό εμβαδόν ${fmtA(NET)} · εξώστες ${fmtA(AREA.b3 + AREA.b4)}`;
cardPlay.onclick = startTour;
cardExplore.onclick = () => {
  hideCard(); if (mode === 'none' || mode === 'tour') { mode = 'none'; setMode('model'); }
  hint.textContent = 'Επιλέξτε έναν χώρο για να μπείτε · ή πατήστε Παρουσίαση'; showHint(5000);
};

/* ------------------------------------------------------------------ */
/* startup                                                             */
/* ------------------------------------------------------------------ */
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight;
  if (mode === 'walk' && !camFly) camera.fov = walkFov(); camera.updateProjectionMatrix();
});
camera.aspect = innerWidth / innerHeight;
player.set(mx(600), mz(500)); lookAtPlan(760, 680); snapView();
mode = 'none'; setMode('model', { instant: true }); orbit.autoRotate = true;
// photo-tour viewpoints (plan points): camera → look target. ?view=NN renders one clean frame for the AI reference.
const VIEWS = {
  '01': [[805, 452], [600, 565]], '02': [[705, 600], [628, 425]], '03': [[600, 615], [770, 650]],
  '04': [[742, 640], [560, 470]], '05': [[700, 500], [500, 590]], '06': [[528, 432], [355, 350]],
  '07': [[345, 420], [540, 300]], '08': [[590, 300], [765, 302], 114, 1.75, 0.7], '09': [[752, 300], [590, 322]],
  '10': [[752, 405], [796, 284]], '11': [[482, 505], [348, 585]], '12': [[360, 470], [465, 660]],
  '13': [[548, 738], [280, 680]], '14': [[290, 748], [275, 575]], '15': [[292, 352], [480, 420]],
  '16': [[862, 480], [918, 330]],
};
const viewId = new URLSearchParams(location.search).get('view');
if (viewId && VIEWS[viewId]) {
  const [[cx, cy], [tx, ty], hfov = 92, eye = 1.55, tilt = 0.1] = VIEWS[viewId];
  state.lampsMode = 'manual'; state.lampsOn = true; applyLamps();
  document.body.classList.add('shot'); mode = 'none'; orbit.enabled = false; orbit.autoRotate = false;
  camera.position.set(mx(cx), eye, mz(cy)); camera.lookAt(mx(tx), eye - tilt, mz(ty));
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hfov / 2)) / camera.aspect));
  camera.updateProjectionMatrix();
}
window.app = { goRoom, ROOMS, state, updateSun, setMode, startTour, AREA, seek: (i, f = 0.5) => { enterShot(i); tour.t = SHOTS[i].dur * f; }, pause: p => tourPause(p), get mode() { return mode; } };
updateSun();

/* ------------------------------------------------------------------ */
/* high-quality pipeline: MSAA + ambient occlusion + tone mapping      */
/* ------------------------------------------------------------------ */
const useComposer = !isTouch || forceHQ;
const rt = new THREE.WebGLRenderTarget(innerWidth * pixelRatio, innerHeight * pixelRatio, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.output = GTAOPass.OUTPUT.Default;
gtao.blendIntensity = 1.0;
gtao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 12 });
{ // glass and sky must not darken the occlusion buffer
  const orig = gtao.render.bind(gtao);
  gtao.render = (...a) => { for (const g of glassMeshes) g.visible = false; sky.visible = false; orig(...a); for (const g of glassMeshes) g.visible = true; sky.visible = true; };
}
composer.addPass(gtao);
composer.addPass(new OutputPass());
gtao.enabled = useComposer;
function draw(dt) { if (gtao.enabled) composer.render(dt); else renderer.render(scene, camera); }
// adaptive quality on real wall-clock time: drop AO first, then resolution; recover when there is headroom
const perf = { frames: 0, t0: performance.now(), good: 0, warm: 0 };
function applyPR() { renderer.setPixelRatio(pixelRatio); composer.setPixelRatio(pixelRatio); composer.setSize(innerWidth, innerHeight); }
function adaptQuality() {
  perf.frames++;
  const now = performance.now(), span = now - perf.t0;
  if (span < 1500) return;
  const fps = perf.frames * 1000 / span; perf.frames = 0; perf.t0 = now;
  if (++perf.warm < 2) return;                      // ignore shader-compile frames at start
  if (fps < 45) {
    perf.good = 0;
    if (gtao.enabled) gtao.enabled = false;
    else if (pixelRatio > 1.0) { pixelRatio = Math.max(1.0, +(pixelRatio * 0.82).toFixed(2)); applyPR(); }
  } else if (fps > 57 && pixelRatio < MAX_PR) {
    if (++perf.good >= 3) { perf.good = 0; pixelRatio = Math.min(MAX_PR, +(pixelRatio + 0.15).toFixed(2)); applyPR(); }
  }
}

/* ------------------------------------------------------------------ */
/* loop                                                                */
/* ------------------------------------------------------------------ */
const clock = new THREE.Clock();
const v3 = new THREE.Vector3();
let mmTick = 0, activeRoom = -1;
function updateWalk(dt) {
  let f = 0, s = 0;
  if (keys.KeyW || keys.ArrowUp) f += 1; if (keys.KeyS || keys.ArrowDown) f -= 1;
  if (keys.KeyD) s += 1; if (keys.KeyA) s -= 1;
  if (keys.ArrowLeft) yaw += dt * 1.6; if (keys.ArrowRight) yaw -= dt * 1.6;
  f -= joy.y; s += joy.x;
  if (f || s) walkTarget = null;
  const speed = keys.ShiftLeft ? 2.4 : 1.35;
  const fx = -Math.sin(cyaw), fz = -Math.cos(cyaw), rx = Math.cos(cyaw), rz = -Math.sin(cyaw);
  let vx = (fx * f + rx * s) * speed, vz = (fz * f + rz * s) * speed;
  if (walkTarget) {
    const dx = walkTarget.x - player.x, dz = walkTarget.y - player.y, d = Math.hypot(dx, dz);
    if (d < 0.05) walkTarget = null;
    else { const sp = Math.min(1.5, d * 1.6 + 0.15); vx = dx / d * sp; vz = dz / d * sp; }
  }
  // velocity eases in and out instead of starting and stopping dead
  const kv = damp(walkTarget ? 5 : 7, dt); vel.x += (vx - vel.x) * kv; vel.y += (vz - vel.y) * kv;
  if (vel.lengthSq() > 1e-6) {
    const before = player.clone();
    player.x += vel.x * dt; player.y += vel.y * dt; resolve(player);
    const moved = player.distanceTo(before) / dt;
    if (walkTarget && moved < vel.length() * 0.25 && vel.length() > 0.3) walkTarget = null;   // blocked by a wall
    if (moved < vel.length() * 0.9) vel.multiplyScalar(0.85);
  }
  // look inertia after a flick, then smooth the camera toward the target view
  if (!pointers.size) { yaw += yawVel * dt; pitch = Math.max(-1.2, Math.min(1.05, pitch + pitchVel * dt)); yawVel *= Math.exp(-dt * 5); pitchVel *= Math.exp(-dt * 5); }
  const kl = damp(isTouch ? 14 : 18, dt); cyaw += (yaw - cyaw) * kl; cpitch += (pitch - cpitch) * kl;
  camera.position.set(player.x, EYE, player.y);
  camera.rotation.set(cpitch, cyaw, 0);
  if (++mmTick % 2 === 0) drawMinimap();
  const px = player.x * S + OX, py = player.y * S + OY;
  let best = -1; for (const i of [5, 4, 1, 0, 2, 3, 6, 7, 8]) { const a = ROOMS[i].area; if (px >= a[0] && px <= a[2] && py >= a[1] && py <= a[3]) { best = i; break; } }
  if (best !== activeRoom) { ROOMS.forEach((r, i) => r.chip.classList.toggle('on', i === best)); activeRoom = best; }
}
let ceilState = null;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (playing) { state.hour += dt * 0.6; if (state.hour >= 20.8) { playing = false; playBtn.textContent = '▶ Μέρα'; } hourIn.value = state.hour; updateSun(); }
  if (camFly) updateFly(dt);
  else if (mode === 'tour') updateTour(dt);
  else if (mode === 'walk') updateWalk(dt);
  else if (mode === 'model') {
    orbit.update();
    for (const r of ROOMS) {
      v3.set(mx(r.label[0]), 1.0, mz(r.label[1])).project(camera);
      r.tag.style.transform = `translate(${(v3.x + 1) / 2 * innerWidth}px,${(1 - v3.y) / 2 * innerHeight}px) translate(-50%,-50%)`;
      r.tag.style.opacity = v3.z < 1 ? 1 : 0;
    }
  }
  // the ceiling and upper floors exist only while the camera is below them
  const c = camera.position.y < H;
  if (c !== ceilState) { ceilState = c; ceilingGroup.visible = c; renderer.shadowMap.needsUpdate = true; }
  streetTrees.visible = camera.position.y < 5;
  draw(dt);
  if (!document.hidden) adaptQuality();
  requestAnimationFrame(frame);
}
renderer.compile(scene, camera);
requestAnimationFrame(() => {
  frame();
  setTimeout(() => { document.getElementById('loader').classList.add('done'); if (!viewId) showCard('start'); setTimeout(() => { window.__ready = true; }, 1500); }, 350);
});
