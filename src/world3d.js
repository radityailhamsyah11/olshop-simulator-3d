/* Olshop Simulator 3D v0.7: dunia kampung (Three.js).
   Diorama jalan kampung dengan kamera miring 3/4, material standar + tone mapping ACES,
   tekstur prosedural (genteng, aspal, paving, keramik, rumput). Tidak ada aset eksternal.
   Membaca state game (S, near, stations, dll dari src/game.js) dan tidak mengubah aturan main. */
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';

const R = window.R = {};
const isMobile = matchMedia('(pointer:coarse)').matches;
const container = document.getElementById('gl');
const labelsEl = document.getElementById('labels');
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);
let seed = 7;
const srnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };

let renderer;
try {
  renderer = new THREE.WebGLRenderer({antialias:true, powerPreference:'high-performance'});
  if (!renderer.getContext()) throw new Error('no webgl');
} catch (e) {
  document.getElementById('boot').innerHTML = 'Browser ini belum mendukung WebGL 😢<br><small>Coba Chrome/Safari terbaru.</small>';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.75 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.5, 900);
camera.position.set(30, 20, 30);
scene.fog = new THREE.Fog(0xcdeeff, 90, 300);

/* ================= helper material & geometri ================= */
const matCache = new Map();
function mat(c, o) {
  const key = c + (o ? JSON.stringify(o) : '');
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial(Object.assign({color:c, roughness:0.82, metalness:0}, o || {}));
    m.userData.plain = true;
    matCache.set(key, m);
  }
  return m;
}
const VC = new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.82, metalness:0});
const VCT = new Map();
function vcT(op) { if (!VCT.has(op)) VCT.set(op, new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.1, metalness:0, transparent:true, opacity:op, depthWrite:false})); return VCT.get(op); }
const VCD = new THREE.MeshStandardMaterial({vertexColors:true, roughness:0.82, side:THREE.DoubleSide});
const geoCache = new Map();
function cg(key, make) { if (!geoCache.has(key)) geoCache.set(key, make()); return geoCache.get(key); }
const BOX = new THREE.BoxGeometry(1, 1, 1);
function mesh(geo, m, x, y, z, parent) {
  const o = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m);
  o.position.set(x || 0, y || 0, z || 0);
  o.castShadow = true; o.receiveShadow = true;
  if (parent) parent.add(o);
  return o;
}
function box(w, h, d, c, x, y, z, parent) { const o = mesh(BOX, c, x, y, z, parent); o.scale.set(w, h, d); return o; }
function cyl(rt, rb, h, seg, c, x, y, z, parent) { return mesh(cg('c' + rt + '_' + rb + '_' + h + '_' + seg, () => new THREE.CylinderGeometry(rt, rb, h, seg)), c, x, y, z, parent); }
function cone(r, h, seg, c, x, y, z, parent) { return mesh(cg('k' + r + '_' + h + '_' + seg, () => new THREE.ConeGeometry(r, h, seg)), c, x, y, z, parent); }
function ball(r, det, c, x, y, z, parent) { return mesh(cg('i' + r + '_' + det, () => new THREE.IcosahedronGeometry(r, det)), c, x, y, z, parent); }
function sph(r, c, x, y, z, parent, ws, hs) { return mesh(cg('s' + r + '_' + (ws || 14), () => new THREE.SphereGeometry(r, ws || 14, hs || 10)), c, x, y, z, parent); }
function capsule(r, len, c, x, y, z, parent) { return mesh(cg('cp' + r + '_' + len, () => new THREE.CapsuleGeometry(r, len, 4, 10)), c, x, y, z, parent); }
/* box dengan UV mengikuti ukuran asli, untuk tekstur berulang */
function tbox(w, h, d, m, tile, x, y, z, parent) {
  const g = cg('tb' + w + '_' + h + '_' + d + '_' + tile, () => {
    const b = new THREE.BoxGeometry(w, h, d), uv = b.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
    return b;
  });
  return mesh(g, m, x, y, z, parent);
}
function prism(w, h, d) {
  return cg('p' + w + '_' + h + '_' + d, () => {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, {depth:d, bevelEnabled:false}); g.translate(0, 0, -d / 2); return g;
  });
}
/* gabungkan mesh di bawah root jadi sedikit draw call (warna polos jadi vertex color) */
function compact(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map(), rm = [];
  root.traverse(o => {
    if (!o.isMesh || o.userData.keep) return;
    for (let p = o.parent; p && p !== root; p = p.parent) if (p.userData.pivot || p.userData.keep) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.clearGroups(); g.morphAttributes = {};
    const mt = o.material;
    let key, material;
    if (mt.userData.plain) {
      const c = mt.color, n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      if (mt.transparent) { key = 'vct' + mt.opacity; material = vcT(mt.opacity); }
      else if (mt.side === THREE.DoubleSide) { key = 'vcd'; material = VCD; }
      else { key = 'vc'; material = VC; }
    } else { key = mt.uuid; material = mt; }
    key += o.castShadow ? '|s' : '|n';
    if (!buckets.has(key)) buckets.set(key, {material, gs:[], cast:o.castShadow});
    buckets.get(key).gs.push(g);
    rm.push(o);
  });
  rm.forEach(o => o.parent.remove(o));
  for (const b of buckets.values()) {
    const m = new THREE.Mesh(mergeGeometries(b.gs, false), b.material);
    m.castShadow = b.cast; m.receiveShadow = true;
    root.add(m);
  }
  return root;
}
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return {t, c, g, draw, redraw(fn) { g.clearRect(0, 0, w, h); fn(g, w, h); t.needsUpdate = true; }};
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function noise(g, w, h, n, a, dark) { for (let i = 0; i < n; i++) { g.fillStyle = (dark ? 'rgba(0,0,0,' : 'rgba(255,255,255,') + Math.random() * a + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); } }
function signPlane(w, h, tex, x, y, z, parent, ry) {
  const m = new THREE.Mesh(cg('pl' + w + '_' + h, () => new THREE.PlaneGeometry(w, h)), new THREE.MeshStandardMaterial({map:tex, roughness:0.7}));
  m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.receiveShadow = true;
  parent.add(m); return m;
}
const FONT = '"Baloo 2", Nunito, system-ui, sans-serif';

/* ================= tekstur prosedural ================= */
const TX = {};
TX.genteng = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#a8492a'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const x = c * 32 + (r % 2 ? 16 : 0), y = r * 32;
    const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, '#c9643c'); gr.addColorStop(0.7, '#a9492a'); gr.addColorStop(1, '#6e2c18');
    g.fillStyle = gr; rrect(g, x - 15, y, 30, 31, [2, 2, 12, 12]); g.fill();
    g.fillStyle = 'rgba(255,220,180,.18)'; g.fillRect(x - 10, y + 4, 4, 22);
  }
  noise(g, w, h, 500, 0.15, true);
}, true);
TX.asphalt = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#55595f'; g.fillRect(0, 0, w, h); noise(g, w, h, 5000, 0.25, true); noise(g, w, h, 2500, 0.12); }, true);
TX.paving = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#8f8a80'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) {
    const x = c * 64 + (r % 2 ? 32 : 0), y = r * 32;
    g.fillStyle = ['#c9c2b3', '#bfb7a6', '#d1cabb'][(r + c + 3) % 3]; g.fillRect(x + 2, y + 2, 60, 28);
  }
  noise(g, w, h, 900, 0.12, true);
}, true);
TX.grass = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#7fb04a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.fillStyle = ['#6e9f3c', '#8cc155', '#5f9134', '#9acb62'][i % 4]; g.fillRect(Math.random() * w, Math.random() * h, 2, 3 + Math.random() * 3); }
}, true);
TX.tile = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#b9ab92'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { g.fillStyle = (r + c) % 2 ? '#efe6d3' : '#e8dcc4'; g.fillRect(c * 64 + 2, r * 64 + 2, 60, 60); }
  noise(g, w, h, 600, 0.06, true);
}, true);
TX.plaster = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, w, h); noise(g, w, h, 1800, 0.08, true); }, true);
TX.wood = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#9c6a3c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#a77346' : '#93613a'; g.fillRect(0, i * 16, w, 15); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * 16 + 15, w, 1); }
  noise(g, w, h, 700, 0.1, true);
}, true);
const M = {
  genteng:new THREE.MeshStandardMaterial({map:TX.genteng.t, roughness:0.75}),
  asphalt:new THREE.MeshStandardMaterial({map:TX.asphalt.t, roughness:0.95}),
  paving:new THREE.MeshStandardMaterial({map:TX.paving.t, roughness:0.9}),
  tile:new THREE.MeshStandardMaterial({map:TX.tile.t, roughness:0.45}),
  wood:new THREE.MeshStandardMaterial({map:TX.wood.t, roughness:0.75}),
  wall:c => { const k = 'w' + c; if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({map:TX.plaster.t, color:c, roughness:0.9})); return matCache.get(k); }
};

/* ================= langit, cahaya ================= */
const skyU = {top:{value:new THREE.Color('#6fb8ff')}, bot:{value:new THREE.Color('#d5efff')}};
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 12), new THREE.ShaderMaterial({
  side:THREE.BackSide, depthWrite:false, fog:false, uniforms:skyU, toneMapped:false,
  vertexShader:'varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader:'uniform vec3 top; uniform vec3 bot; varying float vY; void main(){ gl_FragColor = vec4(mix(bot, top, smoothstep(-0.02, 0.45, vY)), 1.);\n#include <colorspace_fragment>\n}'
}));
sky.renderOrder = -1;
scene.add(sky);
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(16, 24), new THREE.MeshBasicMaterial({color:'#fff3b0', fog:false, toneMapped:false}));
const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(10, 24), new THREE.MeshBasicMaterial({color:'#f1f5ff', fog:false, toneMapped:false}));
scene.add(sunDisc, moonDisc);
const starGeo = new THREE.BufferGeometry();
{
  const a = [];
  for (let i = 0; i < 500; i++) { const th = Math.random() * TAU, ph = rnd(0.12, 1.4); a.push(Math.cos(th) * Math.cos(ph) * 550, Math.sin(ph) * 550, Math.sin(th) * Math.cos(ph) * 550); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
}
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({color:'#ffffff', size:2.2, sizeAttenuation:false, transparent:true, opacity:0, fog:false, depthWrite:false}));
scene.add(stars);
const hemi = new THREE.HemisphereLight(0xdff3ff, 0x6b8f3a, 1.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, {left:-32, right:32, top:32, bottom:-32, near:1, far:160});
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const lampK = new THREE.PointLight(0xffb057, 0, 30, 1.1); lampK.position.set(15, 3.7, -2.4); scene.add(lampK);
const lampA = new THREE.PointLight(0xffd08a, 0, 18, 1.1); lampA.position.set(74, 3.2, 0.8); scene.add(lampA);
const bulbMat = new THREE.MeshStandardMaterial({color:'#fff3c4', emissive:'#ffcf6b', emissiveIntensity:0});
const fairy = ['#ef4444', '#facc15', '#22c55e', '#3b82f6'].map(c => new THREE.MeshStandardMaterial({color:c, emissive:c, emissiveIntensity:0}));

/* ================= tekstur papan ================= */
const texToko = canvasTex(1024, 220, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#16a34a'); gr.addColorStop(1, '#15803d');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#facc15'; g.fillRect(0, h - 26, w, 26);
  g.fillStyle = '#fff'; g.font = '800 104px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText('BERKAH ONLINE', 40, 86);
  g.font = '800 36px ' + FONT; g.fillStyle = '#fef9c3';
  g.fillText('Terima pesanan online · Kirim setiap hari · COD kampung', 44, 162);
  g.fillStyle = '#14532d'; g.font = '800 22px ' + FONT; g.fillText('Tokoku · WA 0812-xxxx-xxxx', 44, h - 12);
  g.fillStyle = '#f97316'; g.beginPath(); g.arc(w - 120, 92, 66, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.font = '800 70px ' + FONT; g.textAlign = 'center'; g.fillText('📦', w - 120, 98);
});
const texAgen = canvasTex(512, 110, (g, w, h) => {
  g.fillStyle = '#1d4ed8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#facc15'; g.fillRect(0, h - 14, w, 14);
  g.fillStyle = '#fff'; g.font = '800 56px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('AGEN EKSPEDISI', w / 2, 46);
  g.font = '700 20px ' + FONT; g.fillText('Terima paket marketplace · buka 08:00–16:30', w / 2, 84);
});
const texKurir = canvasTex(256, 96, (g, w, h) => {
  g.fillStyle = '#fde047'; rrect(g, 0, 0, w, h, 16); g.fill(); g.lineWidth = 6; g.strokeStyle = '#a16207'; g.stroke();
  g.fillStyle = '#713f12'; g.font = '800 40px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PICKUP', w / 2, 50);
});
const texArah = canvasTex(256, 96, (g, w, h) => {
  g.fillStyle = '#166534'; rrect(g, 0, 0, w, h, 10); g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#fff'; g.font = '800 36px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Agen Paket →', w / 2, 50);
});
const texSiap = canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = '#16a34a'; rrect(g, 0, 0, w, h, 12); g.fill();
  g.fillStyle = '#fff'; g.font = '800 34px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SIAP KIRIM', w / 2, 34);
});
const texPromo = canvasTex(128, 170, (g, w, h) => {
  g.fillStyle = '#fde68a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#dc2626'; g.font = '800 30px ' + FONT; g.textAlign = 'center'; g.fillText('HARBOLNAS', w / 2, 40);
  g.fillStyle = '#7a3f12'; g.font = '800 46px ' + FONT; g.fillText('12.12', w / 2, 96);
  g.font = '700 18px ' + FONT; g.fillText('gratis ongkir*', w / 2, 136);
});
const texTutup = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#9ca3af'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#6b7280'; g.lineWidth = 4;
  for (let y = 10; y < h; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = '#fff'; g.font = '800 46px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TUTUP', w / 2, h / 2);
});
let clockShown = -1, dayShown = -1;
const texClock = canvasTex(128, 128, () => {});
function drawClock(m) {
  texClock.redraw((g, w) => {
    g.fillStyle = '#f3ead8'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 60, 0, TAU); g.fill();
    g.lineWidth = 7; g.strokeStyle = '#7a5230'; g.stroke();
    g.fillStyle = '#2b2118';
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.fillRect(64 + Math.cos(a) * 46 - 3, 64 + Math.sin(a) * 46 - 3, 6, 6); }
    const ha = ((m / 60) % 12) / 12 * TAU - Math.PI / 2, ma = (m % 60) / 60 * TAU - Math.PI / 2;
    g.lineCap = 'round';
    g.strokeStyle = '#2b2118'; g.lineWidth = 7; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(ha) * 28, 64 + Math.sin(ha) * 28); g.stroke();
    g.strokeStyle = '#c2410c'; g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(ma) * 42, 64 + Math.sin(ma) * 42); g.stroke();
  });
}
const texCal = canvasTex(128, 160, () => {});
function drawCal(d) {
  const dt = typeof dateOf === 'function' ? dateOf(d) : null;
  texCal.redraw((g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#dc2626'; g.fillRect(0, 0, w, 44);
    g.fillStyle = '#fff'; g.font = '800 28px ' + FONT; g.textAlign = 'center'; g.fillText(dt ? ['JAN','FEB','MAR','APR','MEI','JUN','JUL','AGU','SEP','OKT','NOV','DES'][dt.getMonth()] : 'HARI', w / 2, 33);
    g.fillStyle = '#2b2118'; g.font = '800 84px ' + FONT; g.fillText(String(dt ? dt.getDate() : d), w / 2, 136);
  });
}
drawClock(480); drawCal(1);

/* ================= karakter ================= */
const HAIRCAP = cg('haircap', () => new THREE.SphereGeometry(0.215, 14, 8, 0, TAU, 0, Math.PI * 0.55));
const HIJAB = cg('hijab', () => new THREE.SphereGeometry(0.24, 16, 10, Math.PI / 2 + 0.85, TAU - 1.7, 0, Math.PI * 0.8));
function person(o) {
  o = o || {};
  const g = new THREE.Group();
  const skin = o.skin || '#e2aa7c', shirt = o.shirt || '#f97316', pants = o.pants || '#334155', shoe = o.shoe || '#2b2118';
  const hipY = 0.95;
  const leg = x => {
    const p = new THREE.Group(); p.userData.pivot = true; p.position.set(x, hipY, 0);
    capsule(0.12, 0.6, pants, 0, -0.42, 0, p);
    box(0.2, 0.1, 0.32, shoe, 0, -0.9, 0.05, p);
    g.add(p); return compact(p);
  };
  const legL = leg(-0.13), legR = leg(0.13);
  const body = new THREE.Group(); body.userData.pivot = true; body.position.y = hipY; g.add(body);
  capsule(0.2, 0.12, pants, 0, 0.06, 0, body).scale.set(1.05, 1, 0.72);
  capsule(0.24, 0.4, shirt, 0, 0.44, 0, body).scale.set(1, 1, 0.66);
  if (o.sarong) cyl(0.25, 0.3, 0.62, 12, o.sarong, 0, -0.12, 0, body);
  if (o.apron) box(0.4, 0.55, 0.04, o.apron, 0, 0.32, 0.165, body);
  if (o.vest) { capsule(0.25, 0.3, o.vest, 0, 0.48, 0, body).scale.set(1.02, 1, 0.7); }
  if (o.bag) { const s = box(0.06, 0.78, 0.03, o.bag, 0.02, 0.48, 0.165, body); s.rotation.z = 0.55; box(0.26, 0.22, 0.1, o.bag, -0.27, 0.12, 0.12, body); }
  cyl(0.07, 0.08, 0.14, 8, skin, 0, 0.84, 0, body);
  const arm = x => {
    const p = new THREE.Group(); p.userData.pivot = true; p.position.set(x, 0.72, 0);
    capsule(0.075, 0.24, o.sleeve || shirt, 0, -0.16, 0, p);
    capsule(0.062, 0.26, skin, 0, -0.48, 0, p);
    sph(0.068, skin, 0, -0.68, 0, p, 8, 6);
    body.add(p); return p;
  };
  const armL = arm(-0.32), armR = arm(0.32);
  if (o.hold) cyl(0.06, 0.05, 0.14, 8, o.hold, 0, -0.72, 0.07, armR);
  compact(armL); compact(armR);
  const head = new THREE.Group(); head.position.y = 1.08; body.add(head);
  sph(0.2, skin, 0, 0, 0, head).scale.set(0.95, 1.06, 1);
  sph(0.045, skin, -0.19, 0, 0, head, 6, 5); sph(0.045, skin, 0.19, 0, 0, head, 6, 5);
  sph(0.024, '#1f1a17', -0.07, 0.03, 0.18, head, 6, 5); sph(0.024, '#1f1a17', 0.07, 0.03, 0.18, head, 6, 5);
  box(0.07, 0.014, 0.02, '#3b2416', -0.07, 0.075, 0.18, head); box(0.07, 0.014, 0.02, '#3b2416', 0.07, 0.075, 0.18, head);
  sph(0.03, skin, 0, -0.02, 0.2, head, 6, 5);
  box(0.07, 0.014, 0.02, '#9a4a3a', 0, -0.09, 0.185, head);
  if (o.hijab) {
    mesh(HIJAB, mat(o.hijab, {side:THREE.DoubleSide}), 0, 0.02, -0.01, head);
    cone(0.3, 0.34, 14, o.hijab, 0, -0.2, 0, head);
  } else if (!o.bald) {
    const h = o.hair || '#241811';
    mesh(HAIRCAP, h, 0, 0.03, -0.015, head);
    if (o.long) capsule(0.15, 0.3, h, 0, -0.14, -0.1, head);
  }
  if (o.peci) cyl(0.185, 0.2, 0.13, 14, '#1c1917', 0, 0.17, 0, head);
  if (o.cap) { mesh(HAIRCAP, mat(o.cap), 0, 0.05, 0, head).scale.setScalar(1.05); box(0.3, 0.03, 0.18, o.cap, 0, 0.1, 0.22, head); }
  if (o.helmet) { sph(0.25, o.helmet, 0, 0.04, -0.01, head).scale.set(1, 0.95, 1.05); box(0.3, 0.1, 0.03, '#1f2937', 0, 0.02, 0.24, head); }
  if (o.caping) cone(0.45, 0.22, 12, '#d6b56d', 0, 0.22, 0, head);
  if (o.mustache) box(0.12, 0.025, 0.02, '#e5e7eb', 0, -0.06, 0.195, head);
  compact(body);
  g.userData = {legL, legR, armL, armR, body, hipY, head};
  if (o.scale) g.scale.setScalar(o.scale);
  return g;
}
function anim(p, ph, mv, t, sd, pose) {
  const u = p.userData, sw = mv ? Math.sin(ph) * 0.65 : 0;
  if (pose === 'sit' || pose === 'ride') {
    u.legL.rotation.x = u.legR.rotation.x = pose === 'ride' ? -1.25 : -1.5;
    u.body.position.y = u.hipY + Math.sin(t * 1.5 + sd) * 0.01;
  } else {
    u.legL.rotation.x = sw; u.legR.rotation.x = -sw;
    u.body.position.y = u.hipY + (mv ? Math.abs(Math.sin(ph)) * 0.06 : Math.sin(t * 2 + sd) * 0.012);
  }
  if (pose === 'carry' || pose === 'ride') { u.armL.rotation.x = u.armR.rotation.x = pose === 'ride' ? -1.1 : -1.2; }
  else if (pose === 'kite') { u.armR.rotation.x = -2.3 + Math.sin(t * 2) * 0.15; u.armL.rotation.x = -0.4; }
  else if (pose === 'sit') { u.armL.rotation.x = -0.3; }
  else { u.armL.rotation.x = -sw * 0.8; u.armR.rotation.x = sw * 0.8; }
}
function turnTo(o, a, k) { let d = a - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * Math.min(1, k); }

function bike(col, rider, boxCol) {
  const g = new THREE.Group(), fr = new THREE.Group(); g.add(fr);
  for (const x of [-0.72, 0.72]) {
    const w = cyl(0.33, 0.33, 0.12, 16, '#1f2937', x, 0.33, 0, fr); w.rotation.x = Math.PI / 2;
    const hb = cyl(0.14, 0.14, 0.14, 10, '#9ca3af', x, 0.33, 0, fr); hb.rotation.x = Math.PI / 2;
  }
  capsule(0.17, 0.85, col, 0.02, 0.7, 0, fr).rotation.z = Math.PI / 2;
  box(0.28, 0.72, 0.4, col, 0.6, 0.86, 0, fr);
  capsule(0.15, 0.5, '#111827', -0.2, 0.96, 0, fr).rotation.z = Math.PI / 2;
  box(0.06, 0.06, 0.78, '#111827', 0.7, 1.28, 0, fr);
  box(0.05, 0.14, 0.18, '#fde68a', 0.76, 1.08, 0, fr);
  box(0.5, 0.05, 0.36, '#374151', 0.25, 0.5, 0, fr);
  if (boxCol) { box(0.6, 0.52, 0.6, boxCol, -0.7, 1.28, 0, fr); box(0.62, 0.1, 0.62, '#fff', -0.7, 1.28, 0, fr); }
  compact(fr);
  if (rider) {
    const r = person(rider); r.scale.setScalar(0.88); r.rotation.y = Math.PI / 2; r.position.set(-0.22, 0.2, 0);
    g.add(r); g.userData.rider = r;
  }
  return g;
}
function makeCat() {
  const g = new THREE.Group(), c = '#e8932c', w = '#fff7ed', d = '#c46e17';
  const b = new THREE.Group(); b.userData.pivot = true; g.add(b);
  capsule(0.13, 0.3, c, 0, 0.32, 0, b).rotation.x = Math.PI / 2;
  box(0.2, 0.04, 0.3, w, 0, 0.2, 0.02, b);
  box(0.25, 0.03, 0.05, d, 0, 0.45, -0.1, b); box(0.25, 0.03, 0.05, d, 0, 0.45, 0.06, b);
  sph(0.14, c, 0, 0.48, 0.3, b);
  sph(0.07, w, 0, 0.44, 0.4, b, 8, 6);
  cone(0.05, 0.1, 4, c, -0.08, 0.62, 0.3, b); cone(0.05, 0.1, 4, c, 0.08, 0.62, 0.3, b);
  sph(0.022, '#1f1a17', -0.055, 0.51, 0.42, b, 6, 4); sph(0.022, '#1f1a17', 0.055, 0.51, 0.42, b, 6, 4);
  sph(0.018, '#f472b6', 0, 0.465, 0.46, b, 6, 4);
  compact(b);
  const tail = new THREE.Group(); tail.userData.pivot = true; tail.position.set(0, 0.4, -0.28); g.add(tail);
  capsule(0.03, 0.36, c, 0, 0, -0.2, tail).rotation.x = Math.PI / 2; compact(tail);
  tail.rotation.x = -0.7;
  const legs = [];
  for (const [x, z] of [[-0.07, 0.17], [0.07, 0.17], [-0.07, -0.17], [0.07, -0.17]]) {
    const l = new THREE.Group(); l.userData.pivot = true; l.position.set(x, 0.22, z); g.add(l);
    capsule(0.035, 0.14, c, 0, -0.11, 0, l); compact(l); legs.push(l);
  }
  g.userData = {b, tail, legs};
  return g;
}
function makeChicken(c) {
  const g = new THREE.Group(), b = new THREE.Group(); b.userData.pivot = true; g.add(b);
  sph(0.18, c, 0, 0.36, 0, b).scale.set(0.85, 0.9, 1.2);
  cone(0.12, 0.25, 6, c, 0, 0.5, -0.2, b).rotation.x = -0.7;
  const h = new THREE.Group(); h.userData.pivot = true; h.position.set(0, 0.52, 0.16); b.add(h);
  sph(0.085, c, 0, 0.08, 0.04, h, 8, 6);
  box(0.03, 0.08, 0.1, '#dc2626', 0, 0.18, 0.04, h);
  cone(0.03, 0.08, 4, '#f59e0b', 0, 0.07, 0.14, h).rotation.x = Math.PI / 2;
  compact(h);
  box(0.03, 0.22, 0.03, '#f59e0b', -0.06, 0.11, 0, b); box(0.03, 0.22, 0.03, '#f59e0b', 0.06, 0.11, 0, b);
  compact(b);
  g.userData = {b, h};
  return g;
}

/* ================= dunia statis ================= */
const ST = new THREE.Group(); scene.add(ST);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshStandardMaterial({map:TX.grass.t, roughness:1}));
TX.grass.t.repeat.set(140, 140);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

/* jalan aspal, trotoar paving, kanstin hitam-putih, zebra cross */
tbox(180, 0.06, 5.0, M.asphalt, 6, 40, 0.03, 4.8, ST).castShadow = false;
for (let x = -48; x < 128; x += 4) box(2, 0.065, 0.14, '#f5f5f4', x, 0.035, 4.8, ST).castShadow = false;
tbox(180, 0.1, 1.2, M.paving, 1.2, 40, 0.05, 1.55, ST).castShadow = false;
tbox(180, 0.1, 1.0, M.paving, 1.2, 40, 0.05, 8.9, ST).castShadow = false;
for (let x = -49.5; x < 130; x += 1) { box(1, 0.2, 0.2, (Math.round(x + 49.5) % 2) ? '#f5f5f4' : '#1f2937', x, 0.1, 2.25, ST); box(1, 0.2, 0.2, (Math.round(x + 49.5) % 2) ? '#f5f5f4' : '#1f2937', x, 0.1, 7.4, ST); }
for (let i = 0; i < 7; i++) box(0.55, 0.07, 4.6, '#f5f5f4', 44.2 + i * 1.0, 0.04, 4.8, ST).castShadow = false;
for (let i = 0; i < 6; i++) box(0.6, 0.12, 4.8, i % 2 ? '#facc15' : '#111827', 57 + i * 0.6, 0.06, 4.8, ST).castShadow = false;
box(180, 0.05, 0.7, '#4b6470', 40, 0.02, 7.85, ST).castShadow = false;
for (let x = -30; x < 112; x += 1.3) box(0.1, 1.1, 0.1, '#c8a165', x, 0.55, 9.55, ST);
box(142, 0.07, 0.07, '#b08a50', 41, 0.85, 9.55, ST); box(142, 0.07, 0.07, '#b08a50', 41, 0.45, 9.55, ST);
for (let i = 0; i < 60; i++) box(srnd(0.3, 0.8), 0.07, srnd(0.2, 0.5), '#4a4e54', srnd(-30, 110), 0.035, srnd(2.6, 7.1), ST).castShadow = false;

/* ---- kios BERKAH ONLINE ---- */
const roofG = new THREE.Group(); scene.add(roofG);
{
  const cream = M.wall('#f3e2bd'), woodC = '#8a5a2b';
  tbox(32.4, 0.16, 8, M.tile, 1.4, 15, 0.08, -3.05, ST);
  box(32.4, 0.16, 0.3, '#a8a29e', 15, 0.08, 1.0, ST);
  tbox(32.8, 4.7, 0.35, cream, 3, 15, 2.35, -7.0, ST);
  box(32.4, 1.1, 0.06, '#c7d2fe', 15, 0.55, -6.8, ST);
  tbox(0.35, 4.7, 7.9, cream, 3, -1.0, 2.35, -3.05, ST); tbox(0.35, 4.7, 7.9, cream, 3, 31.0, 2.35, -3.05, ST);
  box(0.06, 1.1, 7.6, '#c7d2fe', -0.8, 0.55, -3.05, ST); box(0.06, 1.1, 7.6, '#c7d2fe', 30.8, 0.55, -3.05, ST);
  for (const x of [-0.95, 30.95]) box(0.42, 4.7, 0.42, '#7a5230', x, 2.35, 0.75, ST);
  for (const x of [7.5, 15, 22.5]) box(0.36, 4.7, 0.36, '#7a5230', x, 2.35, 0.75, roofG);
  box(33, 0.42, 0.48, '#6b4423', 15, 4.6, 0.75, roofG);
  const roof = tbox(34, 0.28, 10.4, M.genteng, 1.2, 15, 5.3, -2.7, roofG); roof.rotation.x = 0.16;
  box(34.2, 0.22, 0.3, '#6b4423', 15, 4.55, 2.4, roofG);
  box(10.6, 2.3, 0.25, '#14532d', 15, 6.2, 1.0, roofG);
  signPlane(10.4, 2.2, texToko.t, 15, 6.2, 1.14, roofG);
  for (let i = 0; i < 26; i++) { const x = -1.2 + i * 1.29, y = 4.2 + Math.sin(i * 0.9) * 0.08; mesh(cg('fb', () => new THREE.IcosahedronGeometry(0.1, 1)), fairy[i % 4], x, y, 2.3, roofG).castShadow = false; }
  for (let i = 0; i < 9; i++) box(0.24, 1.3, 0.03, ['#dc2626', '#facc15', '#16a34a', '#7c3aed', '#0ea5e9', '#f97316'][i % 6], 16.6 + i * 0.36, 3.65, 0.5, roofG).castShadow = false;
  /* rak stok */
  tbox(0.14, 3.8, 1.35, M.wood, 1, 3.05, 1.9, -6.0, ST); tbox(0.14, 3.8, 1.35, M.wood, 1, 7.95, 1.9, -6.0, ST);
  box(5, 3.8, 0.08, '#6b4423', 5.5, 1.9, -6.65, ST);
  for (let i = 0; i < 6; i++) tbox(4.9, 0.09, 1.3, M.wood, 1, 5.5, 0.3 + i * 0.7, -6.0, ST);
  /* meja packing + rak dinding penuh stok */
  tbox(4.2, 0.14, 1.5, M.wood, 1, 12.5, 1.05, -4.65, ST);
  for (const [x, z] of [[10.6, -5.25], [14.4, -5.25], [10.6, -4.05], [14.4, -4.05]]) box(0.12, 1.0, 0.12, '#4b3621', x, 0.5, z, ST);
  box(4.0, 0.06, 1.3, '#8a5a2b', 12.5, 0.35, -4.65, ST);
  box(0.85, 0.55, 0.65, '#c99a62', 12.2, 1.4, -4.8, ST); box(0.87, 0.06, 0.18, '#d6c4a0', 12.2, 1.68, -4.8, ST);
  cyl(0.17, 0.17, 0.11, 14, '#c8a165', 11.2, 1.18, -4.4, ST);
  const bw = cyl(0.26, 0.26, 0.9, 14, mat('#dbeafe', {transparent:true, opacity:0.85, roughness:0.2}), 13.6, 1.38, -4.9, ST); bw.rotation.z = Math.PI / 2;
  box(0.4, 0.02, 0.3, '#fff', 11.6, 1.13, -4.95, ST);
  for (let row = 0; row < 2; row++) {
    tbox(6, 0.08, 0.6, M.wood, 1, 12.5, 2.2 + row * 0.85, -6.5, ST);
    for (let k = 0; k < 11; k++) {
      const c = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#f97316'][Math.floor(srnd(0, 8))];
      box(0.42, srnd(0.35, 0.6), 0.45, c, 9.8 + k * 0.53, 2.24 + row * 0.85 + 0.22, -6.45, ST);
    }
  }
  for (let i = 0; i < 4; i++) box(1.0, 0.8, 0.8, '#b98a54', 1.0 + (i % 2) * 1.05, 0.4 + Math.floor(i / 2) * 0.8, -3.0, ST);
  /* etalase kaca + HP */
  tbox(5, 1.0, 1.0, M.wood, 1, 19.5, 0.5, -0.2, ST);
  box(4.9, 0.62, 0.92, mat('#cfeeff', {transparent:true, opacity:0.3, roughness:0.05}), 19.5, 1.32, -0.2, ST).castShadow = false;
  box(5.04, 0.06, 1.04, '#6b4423', 19.5, 1.65, -0.2, ST);
  for (let i = 0; i < 14; i++) box(0.3, 0.26, 0.3, ['#f97316', '#ec4899', '#3b82f6', '#22c55e', '#a855f7', '#facc15', '#ef4444'][i % 7], 17.4 + (i % 7) * 0.68, 1.15, -0.4 + Math.floor(i / 7) * 0.38, ST);
  cyl(0.3, 0.3, 0.75, 14, mat('#e0f2fe', {transparent:true, opacity:0.5, roughness:0.05}), 17.6, 2.06, -0.25, ST).castShadow = false;
  cyl(0.32, 0.32, 0.1, 14, '#dc2626', 17.6, 2.47, -0.25, ST);
  for (let i = 0; i < 6; i++) ball(0.1, 1, '#fde68a', 17.5 + (i % 3) * 0.1, 1.85 + Math.floor(i / 3) * 0.2, -0.25 + (i % 2) * 0.1, ST);
  cyl(0.2, 0.2, 0.42, 12, mat('#fce7f3', {transparent:true, opacity:0.55, roughness:0.05}), 18.4, 1.89, -0.3, ST);
  box(0.5, 0.1, 0.4, '#374151', 21, 1.73, -0.25, ST);
  /* rak kirim */
  box(3.3, 0.5, 1.35, '#7c8a5e', 26, 0.25, -6.0, ST);
  signPlane(1.9, 0.48, texSiap.t, 26, 2.5, -6.8, ST);
  /* kulkas minuman, galon, tabung gas */
  box(1.0, 2.1, 0.9, '#dc2626', 29.8, 1.05, -6.05, ST);
  box(0.82, 1.6, 0.04, mat('#bfe3ff', {transparent:true, opacity:0.45, roughness:0.05}), 29.8, 1.25, -5.58, ST);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) cyl(0.06, 0.06, 0.3, 8, ['#16a34a', '#f97316', '#2563eb', '#facc15'][k], 29.5 + k * 0.2, 0.75 + r * 0.5, -5.9, ST);
  for (let i = 0; i < 3; i++) cyl(0.27, 0.27, 0.6, 14, mat('#60a5fa', {transparent:true, opacity:0.7, roughness:0.1}), 0.1 + i * 0.58, 0.3, -6.25, ST);
  cyl(0.27, 0.27, 0.6, 14, mat('#60a5fa', {transparent:true, opacity:0.7, roughness:0.1}), 0.4, 0.9, -6.25, ST);
  for (let i = 0; i < 2; i++) { cyl(0.2, 0.22, 0.48, 12, '#65a30d', 1.9 + i * 0.5, 0.26, -6.3, ST); cyl(0.07, 0.07, 0.1, 8, '#9ca3af', 1.9 + i * 0.5, 0.55, -6.3, ST); }
  for (const x of [0.1, 29.9]) { cyl(0.3, 0.22, 0.5, 10, '#b45309', x, 0.25, 0.25, ST); ball(0.45, 1, '#4caf50', x, 0.8, 0.25, ST); ball(0.32, 1, '#66bb6a', x + 0.2, 1.1, 0.15, ST); }
  /* dekorasi dinding */
  signPlane(1.0, 1.0, texClock.t, 15, 3.6, -6.8, ST);
  signPlane(1.1, 1.45, texPromo.t, 8.6, 2.6, -6.8, ST);
  signPlane(0.95, 1.2, texCal.t, 21.5, 2.7, -6.8, ST);
  for (const x of [5, 12.5, 19.5, 26]) { box(0.03, 0.6, 0.03, '#333', x, 4.4, -3, ST); mesh(cg('bulb', () => new THREE.SphereGeometry(0.16, 10, 8)), bulbMat, x, 4.0, -3, ST); }
  /* bale-bale bambu */
  box(3.4, 0.1, 0.95, '#c8a165', 1.9, 0.5, 1.45, ST);
  for (const x of [0.3, 3.5]) for (const z of [1.05, 1.85]) cyl(0.05, 0.05, 0.5, 6, '#a07b45', x, 0.25, z, ST);
  for (let i = 0; i < 8; i++) cyl(0.03, 0.03, 0.95, 6, '#a07b45', 0.35 + i * 0.44, 0.57, 1.45, ST).rotation.x = Math.PI / 2;
  cyl(0.06, 0.05, 0.16, 8, '#7c4a1e', 2.3, 0.64, 1.35, ST);
}

/* ---- rumah kampung ---- */
function house(x, z, w, d, wall, ry, opt) {
  opt = opt || {};
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; ST.add(g);
  box(w + 0.6, 0.3, d + 0.6, '#9ca3af', 0, 0.15, 0, g);
  tbox(w, 3.2, d, M.wall(wall), 3, 0, 1.75, 0, g);
  box(w + 0.02, 0.9, d + 0.02, '#c7b08a', 0, 0.75, 0, g);
  const r = mesh(prism(w + 1.2, 2.0, d + 1.6), M.genteng, 0, 3.35, 0, g);
  r.rotation.y = Math.PI / 2; r.scale.set((d + 1.6) / (w + 1.2), 1, (w + 1.2) / (d + 1.6));
  box(1.0, 2.0, 0.08, '#6b3f22', 0, 1.3, d / 2 + 0.04, g);
  for (const s of [-1, 1]) { box(1.0, 0.9, 0.08, '#9cc8e0', s * w * 0.3, 2.0, d / 2 + 0.04, g); box(1.15, 0.1, 0.12, '#6b3f22', s * w * 0.3, 1.5, d / 2 + 0.06, g); box(0.06, 0.9, 0.1, '#6b3f22', s * w * 0.3, 2.0, d / 2 + 0.07, g); }
  const te = tbox(w + 0.6, 0.12, 1.7, M.genteng, 1.2, 0, 3.05, d / 2 + 0.85, g); te.rotation.x = 0.22;
  for (const s of [-1, 1]) box(0.14, 2.9, 0.14, '#6b3f22', s * (w / 2 - 0.1), 1.45, d / 2 + 1.55, g);
  if (opt.pot) for (let i = 0; i < 3; i++) { cyl(0.2, 0.15, 0.32, 8, '#9a3412', -w / 2 + 0.6 + i * 0.6, 0.46, d / 2 + 0.9, g); ball(0.28, 1, '#4d7c0f', -w / 2 + 0.6 + i * 0.6, 0.8, d / 2 + 0.9, g); }
  return g;
}
house(-9, -5.5, 8, 6, '#fff0d6', 0, {pot:true});
house(36.6, -6.2, 6.6, 5.6, '#e6f2d8', 0, {pot:true});
house(87, -5.5, 9, 6, '#fde4d0');
house(-20, -6, 7, 6, '#dbeafe');
house(98, -6, 7, 6, '#fef3c7', 0, {pot:true});
house(8, -16, 8, 6, '#fce7f3'); house(22, -16, 7, 6, '#ecfccb');
house(48, -36, 7, 6, '#fff0d6'); house(60, -38, 6, 5, '#e0f2fe');
house(-8, 18, 8, 6, '#fde68a', Math.PI); house(24, 19, 7, 6, '#e0e7ff', Math.PI); house(54, 18.5, 8, 6, '#fce7f3', Math.PI); house(80, 19, 7, 6, '#ecfccb', Math.PI);
/* musholla */
{
  const g = new THREE.Group(); g.position.set(76, 0, -18); ST.add(g);
  box(9, 0.4, 8, '#d1d5db', 0, 0.2, 0, g);
  tbox(7, 3.6, 6, M.wall('#f8fafc'), 3, 0, 2.2, 0, g);
  box(7.04, 0.5, 6.04, '#16a34a', 0, 4.1, 0, g);
  sph(2.1, '#15803d', 0, 4.4, 0, g, 18, 10).scale.set(1, 0.9, 1);
  cyl(0.06, 0.06, 1.2, 6, '#facc15', 0, 6.6, 0, g);
  cyl(0.5, 0.6, 8, 10, '#f8fafc', 4.6, 4, 2.6, g); cone(0.7, 1.4, 10, '#15803d', 4.6, 8.7, 2.6, g);
  for (const xx of [-2, 0, 2]) box(1, 2, 0.08, '#14532d', xx, 1.6, 3.03, g);
}

/* ---- sawah ---- */
const RICE = [];
{
  const x0 = 41.6, x1 = 62.4;
  for (let r = 0; r < 4; r++) {
    const z0 = -2.2 - r * 7, z1 = z0 - 6.4;
    box(x1 - x0, 0.1, 6.4, r % 2 ? '#79a84a' : '#86b65a', (x0 + x1) / 2, 0.05 + r * 0.06, (z0 + z1) / 2, ST).castShadow = false;
    box(x1 - x0, 0.03, 6.0, mat('#7cc0d8', {transparent:true, opacity:0.4, roughness:0.05}), (x0 + x1) / 2, 0.11 + r * 0.06, (z0 + z1) / 2, ST).castShadow = false;
    box(x1 - x0, 0.28, 0.6, '#9a7d52', (x0 + x1) / 2, 0.14 + r * 0.06, z1 - 0.3, ST);
    for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.8) for (let z = z0 - 0.4; z > z1 + 0.2; z -= 0.8) RICE.push([x + srnd(-0.12, 0.12), 0.1 + r * 0.06, z + srnd(-0.12, 0.12)]);
  }
  box(0.6, 0.3, 30, '#9a7d52', 52, 0.15, -16, ST);
  for (let x = x0; x <= x1; x += 1.2) box(0.08, 0.9, 0.08, '#c8a165', x, 0.45, -1.75, ST);
  box(x1 - x0, 0.06, 0.06, '#b08a50', (x0 + x1) / 2, 0.75, -1.75, ST);
  box(0.1, 2.4, 0.1, '#8d6a4a', 49, 1.2, -9, ST); box(1.6, 0.08, 0.08, '#8d6a4a', 49, 1.9, -9, ST);
  box(0.7, 0.8, 0.3, '#ef4444', 49, 1.6, -9, ST); sph(0.22, '#f5deb3', 49, 2.45, -9, ST); cone(0.55, 0.3, 12, '#d6b56d', 49, 2.75, -9, ST);
  const gx = 58, gz = -15;
  for (const [a, b] of [[-1.2, -1], [1.2, -1], [-1.2, 1], [1.2, 1]]) cyl(0.07, 0.07, 2.6, 6, '#8d6a4a', gx + a, 1.3, gz + b, ST);
  box(2.7, 0.1, 2.3, '#c8a165', gx, 0.9, gz, ST);
  const gr = cone(2.3, 1.4, 4, '#caa45a', gx, 3.2, gz, ST); gr.rotation.y = Math.PI / 4;
}
const riceMat = new THREE.MeshStandardMaterial({color:'#ffffff', roughness:0.9});
const riceTime = {value:0};
riceMat.onBeforeCompile = sh => {
  sh.uniforms.uTime = riceTime;
  sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec4 wp0 = instanceMatrix * vec4(0.,0.,0.,1.);\nfloat sw = sin(uTime*1.7 + wp0.x*0.6 + wp0.z*0.4) * 0.16 * max(position.y + 0.35, 0.);\ntransformed.x += sw; transformed.z += sw*0.4;\n#endif');
};
const rice = new THREE.InstancedMesh(new THREE.ConeGeometry(0.15, 0.75, 5), riceMat, RICE.length);
{
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  RICE.forEach((p, i) => {
    m4.makeRotationY(Math.random() * 3); m4.setPosition(p[0], p[1] + 0.37, p[2]);
    rice.setMatrixAt(i, m4);
    rice.setColorAt(i, c.set(Math.random() < 0.15 ? '#c9b458' : Math.random() < 0.5 ? '#5f9e3a' : '#6fb043'));
  });
  rice.receiveShadow = true;
  scene.add(rice);
}
{
  const n = isMobile ? 300 : 650, gr = new THREE.InstancedMesh(new THREE.ConeGeometry(0.1, 0.4, 3), riceMat, n);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let x, z;
    do { x = rnd(-30, 110); z = rnd(-12, 24); } while ((z > 0.6 && z < 9.9) || (x > -1.5 && x < 31.5 && z > -7.5 && z < 1.2) || (x > 41 && x < 63 && z < -1.5));
    m4.makeRotationY(Math.random() * 3); m4.setPosition(x, 0.18, z);
    gr.setMatrixAt(i, m4); gr.setColorAt(i, c.set(Math.random() < 0.5 ? '#5f9a33' : '#78b444'));
  }
  scene.add(gr);
}

/* ---- agen ekspedisi ---- */
{
  const x = 74, z = -4.4, wall = M.wall('#f8fafc');
  box(12.6, 0.25, 8.2, '#9ca3af', x, 0.12, z, ST);
  tbox(12.2, 4.2, 0.3, wall, 3, x, 2.1, -8.1, ST);
  tbox(0.3, 4.2, 7.6, wall, 3, 68, 2.1, z, ST); tbox(0.3, 4.2, 7.6, wall, 3, 80, 2.1, z, ST);
  tbox(3.6, 4.2, 0.3, wall, 3, 69.8, 2.1, -0.7, ST); tbox(3.6, 4.2, 0.3, wall, 3, 78.2, 2.1, -0.7, ST);
  tbox(4.8, 1.3, 0.3, wall, 3, x, 3.55, -0.7, ST);
  box(12.2, 0.6, 0.32, '#1d4ed8', x, 0.3, -0.68, ST);
  box(4.8, 1.1, 0.9, '#475569', x, 0.55, -0.55, ST); box(5, 0.08, 1.0, '#e2e8f0', x, 1.12, -0.55, ST);
  box(11.6, 0.08, 7, '#cbd5e1', x, 0.27, z, ST);
  for (let i = 0; i < 12; i++) box(srnd(0.6, 1), srnd(0.4, 0.7), srnd(0.6, 0.9), i % 3 ? '#c99a62' : '#374151', 70.5 + (i % 4) * 1.1, 0.55 + Math.floor(i / 4) * 0.6, -7.3, ST);
  box(12.8, 0.3, 8.6, '#334155', x, 4.35, z, ST);
  box(7.2, 1.3, 0.25, '#1e3a8a', x, 5.2, -0.55, ST);
  signPlane(7, 1.2, texAgen.t, x, 5.2, -0.41, ST);
  for (let i = 0; i < 8; i++) { const s = box(0.62, 0.08, 1.5, i % 2 ? '#1d4ed8' : '#f8fafc', 71.8 + i * 0.62, 2.85, 0.0, ST); s.rotation.x = 0.35; }
  box(0.1, 1.6, 0.1, '#334155', 45, 0.8, -1.2, ST);
  signPlane(2.0, 0.75, texArah.t, 45, 1.75, -1.12, ST);
}
/* ---- gunung, bukit, pohon ---- */
for (const [x, z, r, h, c] of [[-70, -190, 80, 70, '#6f9a8c'], [20, -210, 100, 95, '#7aa597'], [110, -195, 85, 75, '#6f9a8c'], [190, -210, 90, 80, '#83aea0'], [-150, -200, 80, 65, '#8db6a9']]) {
  const m = cone(r, h, 9, c, x, h / 2 - 2, z, ST); m.castShadow = false;
}
for (const [x, z, s] of [[-30, -65, 30], [30, -75, 36], [90, -68, 30], [140, -75, 34], [-80, -55, 26]]) { const m = ball(s, 2, '#6f9f4c', x, -s * 0.55, z, ST); m.scale.y = 0.55; m.castShadow = false; }
const PALMS = [];
function palm(x, z, h, lean) {
  const tr = new THREE.Group(); tr.position.set(x, 0, z); ST.add(tr);
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const y = i * h / segs, off = Math.pow(i / segs, 1.6) * lean;
    cyl(0.17 - i * 0.012, 0.2 - i * 0.012, h / segs + 0.05, 8, i % 2 ? '#8a6a3d' : '#9c7a48', off, y + h / segs / 2, 0, tr);
  }
  const crown = new THREE.Group(); crown.position.set(x + lean, h, z); scene.add(crown);
  for (let i = 0; i < 9; i++) {
    const lf = new THREE.Group(); lf.rotation.y = i / 9 * TAU; crown.add(lf);
    const b = box(0.55, 0.04, 2.8, i % 2 ? '#3f8f3a' : '#4fa846', 0, 0, 1.35, lf); b.rotation.x = 0.5;
    const b2 = box(0.35, 0.04, 1.2, '#5bb552', 0, -0.62, 2.9, lf); b2.rotation.x = 0.95;
  }
  for (let i = 0; i < 4; i++) sph(0.17, '#7c5a32', Math.cos(i * 1.6) * 0.22, -0.2, Math.sin(i * 1.6) * 0.22, crown, 8, 6);
  compact(crown);
  PALMS.push({crown, seed:Math.random() * 9});
}
function tree(x, z, s) {
  const g = new THREE.Group(); g.position.set(x, 0, z); ST.add(g);
  cyl(0.28 * s, 0.4 * s, 2.6 * s, 8, '#6b4a2b', 0, 1.3 * s, 0, g);
  ball(1.7 * s, 1, '#3f8f3a', 0, 3.4 * s, 0, g); ball(1.2 * s, 1, '#58a84a', 1.1 * s, 3.0 * s, 0.4 * s, g); ball(1.2 * s, 1, '#367f32', -1.0 * s, 3.1 * s, -0.3 * s, g); ball(1.0 * s, 1, '#4c9c42', 0.2 * s, 4.3 * s, 0.2 * s, g);
}
function banana(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); ST.add(g);
  cyl(0.16, 0.22, 2.2, 8, '#7fa650', 0, 1.1, 0, g);
  for (let i = 0; i < 6; i++) { const l = new THREE.Group(); l.position.y = 2.1; l.rotation.y = i / 6 * TAU; g.add(l); const b = box(0.7, 0.04, 1.9, '#5fb04a', 0, 0.25, 0.85, l); b.rotation.x = -0.5; }
}
function bush(x, z, s) { ball(0.8 * s, 1, '#4f8f33', x, 0.5 * s, z, ST); ball(0.6 * s, 1, '#66a83f', x + 0.6 * s, 0.4 * s, z + 0.2, ST); }
for (const [x, z, h, l] of [[-3.5, -1, 7, 0.8], [-5, 5.5, 8, -0.6], [32.2, -9, 7.5, 0.5], [40.8, -9.5, 8, -0.7], [63.5, -7.5, 7, 0.6], [81, -9.6, 8.5, -0.5], [88, 2.5, 7.5, 0.7], [5, 13.5, 8, 0.6], [30, 14, 7, -0.6], [62, 13, 8, 0.5], [92, 13, 8, 0.6], [-14, 12, 7, 0.5]]) palm(x, z, h, l);
tree(64.8, -3.2, 1.05); tree(-7, -12, 1.2); tree(31, -12.5, 1.1); tree(88, -13, 1.2); tree(14, 24, 1.1); tree(70, 24, 1); tree(-24, 4, 1.2); tree(104, 3, 1.1);
for (const [x, z] of [[36, 12], [-2, 12.5], [78, 11.5], [45, 12.5], [18, 11.8], [98, 12]]) banana(x, z);
for (const [x, z, s] of [[10, 10.6, 1], [24, 10.8, 0.9], [40, 10.6, 1.1], [60, 10.7, 1], [84, 10.6, 0.9], [-8, 10.7, 1], [66.3, -1.2, 0.8], [81, -1.2, 0.9], [32, -0.6, 0.7]]) bush(x, z, s);
/* tiang listrik & lampu jalan */
{
  const tops = [];
  for (let x = -24; x <= 112; x += 17) { cyl(0.11, 0.13, 8, 8, '#6b7280', x, 4, -9.4, ST); box(1.8, 0.12, 0.12, '#6b7280', x, 7.6, -9.4, ST); tops.push(x); }
  const pts = [];
  for (const dz of [-0.75, 0.75]) for (let i = 0; i < tops.length - 1; i++) {
    for (let k = 0; k < 8; k++) {
      const a = k / 8, b = (k + 1) / 8, sag = t => 7.6 - Math.sin(t * Math.PI) * 0.7;
      pts.push(lerp(tops[i], tops[i + 1], a) + dz, sag(a), -9.4, lerp(tops[i], tops[i + 1], b) + dz, sag(b), -9.4);
    }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({color:'#374151'})));
  for (const x of [8, 40, 70]) {
    cyl(0.08, 0.1, 5.5, 8, '#475569', x, 2.75, 8.5, ST);
    box(0.1, 0.1, 1.6, '#475569', x, 5.45, 7.75, ST);
    mesh(cg('slamp', () => new THREE.BoxGeometry(0.45, 0.14, 0.7)), bulbMat, x, 5.35, 7.0, ST).castShadow = false;
  }
}
compact(ST); compact(roofG);

/* ================= benda dinamis ================= */
function productMesh(id) {
  const g = new THREE.Group();
  if (id === 'kaos') { box(0.6, 0.12, 0.5, '#fb923c', 0, 0.06, 0, g); box(0.6, 0.12, 0.5, '#f5f5f4', 0, 0.18, 0, g); box(0.6, 0.12, 0.5, '#1f2937', 0, 0.3, 0, g); }
  else if (id === 'case') { box(0.3, 0.5, 0.07, '#ec4899', -0.1, 0.25, 0, g); box(0.3, 0.5, 0.07, '#1f2937', 0.12, 0.25, 0.08, g); }
  else if (id === 'gelas') { cyl(0.16, 0.14, 0.34, 14, '#f5f5f4', 0, 0.17, 0, g); mesh(cg('tor', () => new THREE.TorusGeometry(0.09, 0.025, 6, 12)), '#f5f5f4', 0.18, 0.19, 0, g); }
  else if (id === 'tas') { box(0.55, 0.42, 0.2, '#92400e', 0, 0.21, 0, g); box(0.4, 0.04, 0.04, '#78350f', 0, 0.46, 0, g); }
  else { cyl(0.09, 0.1, 0.34, 12, '#a78bfa', 0, 0.17, 0, g); cyl(0.05, 0.05, 0.12, 10, '#f5f5f4', 0, 0.4, 0, g); }
  return compact(g);
}
const PIDS = ['kaos', 'case', 'gelas', 'tas', 'serum'];
const stockSlots = PIDS.map((id, r) => {
  const arr = [];
  for (let k = 0; k < 6; k++) { const m = productMesh(id); m.position.set(3.6 + k * 0.78, 0.35 + r * 0.7, -5.95); m.visible = false; scene.add(m); arr.push(m); }
  return arr;
});
function parcelBox(w, h, d) {
  const g = new THREE.Group();
  box(w, h, d, '#c99a62', 0, 0, 0, g); box(w + 0.02, h + 0.02, 0.12, '#a8a29e', 0, 0, 0, g);
  box(w * 0.45, 0.02, d * 0.4, '#fff', w * 0.15, h / 2 + 0.01, d * 0.18, g); box(w * 0.3, 0.025, 0.04, '#111', w * 0.15, h / 2 + 0.012, d * 0.1, g);
  return compact(g);
}
function polymailer(w, d) {
  const g = new THREE.Group();
  capsule(0.09, w - 0.2, '#374151', 0, 0, 0, g).rotation.z = Math.PI / 2;
  g.children[0].scale.set(1, 1, d / 0.18);
  box(w * 0.42, 0.02, d * 0.45, '#fff', w * 0.1, 0.1, 0, g); box(w * 0.3, 0.025, 0.04, '#111', w * 0.1, 0.11, -0.05, g);
  return compact(g);
}
function parcelPair(w, h, d) {
  const g = new THREE.Group(), a = parcelBox(w, h, d), b = polymailer(w * 1.05, d * 1.1);
  g.add(a, b); g.userData = {box:a, bag:b}; return g;
}
const outboxSlots = [];
for (let i = 0; i < 6; i++) { const p = parcelPair(0.95, 0.5, 0.8); p.position.set(25 + (i % 3) * 1.0, 0.78 + Math.floor(i / 3) * 0.52, -6.0); p.rotation.y = srnd(-0.12, 0.12); p.visible = false; scene.add(p); outboxSlots.push(p); }
/* stok kemasan di kolong meja */
const supMesh = {
  plastik:box(0.7, 1, 0.5, '#374151', 11.2, 0.38, -4.65),
  kardus:box(0.9, 1, 0.7, '#b98a54', 12.4, 0.38, -4.65),
  bubble:cyl(0.22, 0.22, 0.7, 12, mat('#dbeafe', {roughness:0.2}), 13.7, 0.6, -4.65)
};
supMesh.bubble.rotation.z = Math.PI / 2;
Object.values(supMesh).forEach(m => scene.add(m));
/* layar HP di etalase berkedip saat ada chat */
const padScreenMat = new THREE.MeshStandardMaterial({color:'#93c5fd', emissive:'#3b82f6', emissiveIntensity:0.2});
{
  const st = box(0.05, 0.4, 0.05, '#374151', 21, 1.9, -0.3); scene.add(st);
  const tab = new THREE.Group(); tab.position.set(21, 2.2, -0.25); tab.rotation.x = -0.35; scene.add(tab);
  box(0.75, 0.55, 0.05, '#111827', 0, 0, 0, tab);
  mesh(BOX, padScreenMat, 0, 0, 0.03, tab).scale.set(0.65, 0.45, 0.01);
}
/* upgrade yang kelihatan di kios */
const UPV = {};
function upGroup(k, build) { const g = new THREE.Group(); build(g); compact(g); g.visible = false; scene.add(g); UPV[k] = g; return g; }
upGroup('printer', g => { box(0.6, 0.28, 0.48, '#e5e7eb', 14.05, 1.27, -4.95, g); box(0.4, 0.02, 0.3, '#fff', 14.05, 1.32, -4.62, g); box(0.07, 0.04, 0.02, '#22c55e', 14.25, 1.37, -4.7, g); });
upGroup('meja', g => { box(1.2, 1.4, 0.7, '#60a5fa', 9.4, 0.7, -6.2, g); for (let i = 0; i < 3; i++) box(1.1, 0.04, 0.02, '#1e3a8a', 9.4, 0.3 + i * 0.45, -5.84, g); });
upGroup('keranjang', g => { box(0.7, 0.35, 0.45, '#ef4444', 8.6, 0.18, -4.6, g); box(0.62, 0.3, 0.38, '#fca5a5', 8.6, 0.22, -4.6, g); });
upGroup('troli', g => { box(1.0, 0.08, 0.6, '#64748b', 23.6, 0.3, -5.6, g); box(0.06, 1.0, 0.6, '#64748b', 23.1, 0.8, -5.6, g); for (const x of [23.2, 24]) for (const z of [-5.85, -5.35]) cyl(0.08, 0.08, 0.05, 10, '#111', x, 0.1, z, g).rotation.x = Math.PI / 2; });
upGroup('ring', g => { cyl(0.03, 0.03, 1.9, 6, '#111827', 23.4, 0.95, -4.4, g); const t = mesh(cg('ringl', () => new THREE.TorusGeometry(0.42, 0.05, 8, 24)), new THREE.MeshStandardMaterial({color:'#fff', emissive:'#fff7d6', emissiveIntensity:1.2}), 23.4, 2.15, -4.4, g); t.userData.keep = true; });
upGroup('wifi', g => { box(0.6, 0.12, 0.4, '#f5f5f4', 5.5, 4.27, -6.0, g); box(0.03, 0.4, 0.03, '#111', 5.3, 4.5, -6.15, g); box(0.03, 0.4, 0.03, '#111', 5.7, 4.5, -6.15, g); box(0.06, 0.04, 0.02, '#22c55e', 5.5, 4.27, -5.79, g); });
upGroup('kopi', g => { box(1.1, 1.0, 0.8, '#8a5a2b', 28.3, 0.5, -6.1, g); box(0.5, 0.7, 0.45, '#1f2937', 28.1, 1.35, -6.1, g); box(0.28, 0.08, 0.22, '#dc2626', 28.1, 1.52, -5.86, g); cyl(0.08, 0.07, 0.14, 10, '#fff', 28.6, 1.07, -5.9, g); });
upGroup('cctv', g => { box(0.36, 0.2, 0.2, '#e5e7eb', 12.5, 4.1, -6.7, g); box(0.05, 0.05, 0.02, '#ef4444', 12.5, 4.1, -6.59, g); });
upGroup('sandal', g => { box(0.3, 0.03, 0.12, '#16a34a', 0.6, 0.18, 0.6, g); box(0.3, 0.03, 0.12, '#16a34a', 0.6, 0.18, 0.8, g); });
const fanG = new THREE.Group(); scene.add(fanG); fanG.visible = false; UPV.kipas = fanG;
{
  const base = new THREE.Group(); cyl(0.32, 0.36, 0.06, 12, '#1f2937', 0, 0.03, 0, base); cyl(0.04, 0.04, 1.4, 6, '#9ca3af', 0, 0.72, 0, base); sph(0.16, '#1f2937', 0, 1.45, -0.08, base); compact(base); fanG.add(base);
  const cage = mesh(cg('fcage', () => new THREE.TorusGeometry(0.38, 0.02, 6, 24)), '#9ca3af', 0, 1.45, 0.12); fanG.add(cage);
  const bl = new THREE.Group(); bl.position.set(0, 1.45, 0.1); fanG.add(bl);
  for (let i = 0; i < 3; i++) { const pv = new THREE.Group(); pv.rotation.z = i / 3 * TAU; box(0.14, 0.32, 0.02, '#60a5fa', 0, 0.17, 0, pv); bl.add(pv); }
  fanG.position.set(29.3, 0, -3.8); fanG.rotation.y = -0.9; fanG.userData.bl = bl;
}
const kurirZone = new THREE.Group(); scene.add(kurirZone); kurirZone.visible = false;
{
  for (let x = 33; x < 41.5; x += 0.9) box(0.5, 0.03, 0.12, '#eab308', x, 0.11, 1.0, kurirZone).castShadow = false;
  box(0.1, 1.9, 0.1, '#7a5230', 33.2, 0.95, 1.0, kurirZone);
  compact(kurirZone);
  signPlane(1.4, 0.55, texKurir.t, 33.2, 1.95, 1.08, kurirZone);
}
const shutter = new THREE.Group(); scene.add(shutter);
signPlane(4.8, 2.3, texTutup.t, 0, 0, 0, shutter); shutter.position.set(74, 2.2, -0.52);

/* ---- karakter ---- */
const player = person({shirt:'#f97316', apron:'#1f2937', bag:'#2563eb', hair:'#241811', pants:'#334155', shoe:'#3a2a1e'});
scene.add(player);
const handParcels = [];
for (let i = 0; i < 6; i++) { const p = parcelPair(0.6, 0.32, 0.48); p.position.set(0, 1.3 + i * 0.34, 0.52); p.visible = false; player.add(p); handParcels.push(p); }
const bapak = person({shirt:'#f5f5f4', sarong:'#4b5d8a', peci:true, skin:'#c98d5f', mustache:true, bald:true, hold:'#fef3c7', pants:'#4b5d8a'});
scene.add(bapak); bapak.position.set(1.35, -0.38, 1.4);
const staff = person({shirt:'#1d4ed8', cap:'#facc15', pants:'#1f2937'});
scene.add(staff); staff.position.set(74, 0.25, -1.6);
const LOOKS = [
  {shirt:'#e91e63', hijab:'#fde68a', pants:'#4c1d95'},
  {shirt:'#0f766e', hair:'#111', pants:'#1f2937', cap:'#dc2626'},
  {shirt:'#a16207', hair:'#3b2416', pants:'#334155', long:true, skin:'#f0c7a0'},
  {shirt:'#3f51b5', peci:true, pants:'#78350f', sarong:'#14532d', skin:'#c98d5f'},
  {shirt:'#ff9800', hijab:'#0ea5e9', pants:'#1e3a8a'},
  {shirt:'#607d8b', hair:'#111', pants:'#111827', skin:'#b97a50'}
];
const queueP = LOOKS.map(l => { const p = person(l); p.visible = false; scene.add(p); return {m:p, x:60, z:4, ph:0, on:false}; });
const walkers = LOOKS.slice(0, 4).map((l, i) => { const p = person(Object.assign({}, l, i === 3 ? {caping:true, peci:false} : {})); scene.add(p); return {m:p, x:38 + i * 6, z:i % 2 ? 8.9 : 1.6, dir:i % 2 ? 1 : -1, sp:rnd(1.3, 2), ph:0}; });
const walkIn = LOOKS.slice(0, 4).map(l => { const p = person(l); p.visible = false; scene.add(p); return p; });
const wiState = {ref:null, x:0, z:0, m:null, ph:0};
const kid = person({shirt:'#ef4444', hair:'#111', pants:'#1e40af', scale:0.62}); scene.add(kid); kid.position.set(46.6, 0.3, -4.6); kid.rotation.y = Math.PI * 0.85;
const kite = new THREE.Group(); scene.add(kite);
{
  const d = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshStandardMaterial({color:'#ef4444', side:THREE.DoubleSide}));
  d.rotation.z = Math.PI / 4; kite.add(d);
  const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshStandardMaterial({color:'#facc15', side:THREE.DoubleSide}));
  d2.rotation.z = Math.PI / 4; d2.position.z = 0.01; kite.add(d2);
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(BOX, mat(i % 2 ? '#f97316' : '#fff')); t.scale.set(0.15, 0.3, 0.02); t.position.set(Math.sin(i) * 0.1, -1.1 - i * 0.4, 0); kite.add(t); }
}
const kiteLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:12}, () => new THREE.Vector3())), new THREE.LineBasicMaterial({color:'#f5f5f4'}));
scene.add(kiteLine);
const cat = makeCat(); scene.add(cat);
const catS = {x:6, z:2.6, tx:6, tz:2.6, wait:2, ph:0, jump:0};
const chickens = ['#f5f5f4', '#b45309', '#f5f5f4'].map((c, i) => { const m = makeChicken(c); scene.add(m); return {m, x:44 + i * 5, z:0.2 + i * 0.4, tx:44, tz:0.5, wait:rnd(0, 3)}; });
const passBikes = [{m:bike('#e11d48', {shirt:'#fde68a', helmet:'#e11d48', pants:'#1f2937'}), x:-20, dir:1, z:5.9, sp:12, horn:false},
                   {m:bike('#0ea5e9', {shirt:'#f5f5f4', helmet:'#111827', pants:'#334155'}), x:120, dir:-1, z:3.6, sp:10, horn:false}];
passBikes.forEach(b => scene.add(b.m));
const parked = bike('#16a34a', null); parked.position.set(66.4, 0, -1.4); parked.rotation.y = 0.4; scene.add(parked);
const parked2 = bike('#1f2937', null); parked2.position.set(-0.3, 0.1, 1.6); parked2.rotation.y = -1.2; scene.add(parked2);
const COLS = ['#16a34a', '#2563eb', '#dc2626', '#9333ea'];
const cBikes = COLS.map(c => { const b = bike(c, {shirt:c, helmet:c, pants:'#1f2937', vest:'#facc15'}, c); b.visible = false; scene.add(b); return {m:b, id:null, x:110, tx:110}; });

const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.2, 32), new THREE.MeshBasicMaterial({color:'#f97316', transparent:true, opacity:0.85, depthWrite:false, toneMapped:false}));
ring.rotation.x = -Math.PI / 2; ring.position.y = 0.2; scene.add(ring);
const tapMark = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.4, 20), new THREE.MeshBasicMaterial({color:'#fff', transparent:true, opacity:0, depthWrite:false}));
tapMark.rotation.x = -Math.PI / 2; tapMark.position.y = 0.21; scene.add(tapMark);
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.8, 4), new THREE.MeshStandardMaterial({color:'#f97316', emissive:'#c2410c', emissiveIntensity:0.6}));
arrow.rotation.x = Math.PI; scene.add(arrow);
const clouds = [];
for (let i = 0; i < 10; i++) {
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) ball(rnd(2.5, 4.5), 1, '#ffffff', k * 3.2 - 5, rnd(-0.6, 0.8), rnd(-1, 1), g);
  compact(g); g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  g.position.set(rnd(-80, 160), rnd(30, 46), rnd(-140, -50)); g.scale.y = 0.6;
  scene.add(g); clouds.push({g, sp:rnd(0.6, 1.4)});
}
const RAIN_N = isMobile ? 600 : 1100;
const rainPos = new Float32Array(RAIN_N * 6);
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({color:'#dbeafe', transparent:true, opacity:0.5}));
rain.frustumCulled = false; rain.visible = false; scene.add(rain);
const rainD = Array.from({length:RAIN_N}, () => [rnd(-32, 32), rnd(0, 26), rnd(-26, 20)]);

/* ================= label HTML di atas dunia ================= */
const LB = new Map();
let frameNo = 0, VW = innerWidth, VH = innerHeight;
const _v = new THREE.Vector3();
function label(key, cls, html, x, y, z, op) {
  let o = LB.get(key);
  if (!o) { const el = document.createElement('div'); labelsEl.appendChild(el); o = {el, html:null, cls:null}; LB.set(key, o); }
  o.used = frameNo;
  if (o.cls !== cls) { o.el.className = 'lb ' + cls; o.cls = cls; }
  if (o.html !== html) { o.el.innerHTML = html; o.html = html; }
  _v.set(x, y, z).project(camera);
  if (_v.z > 1 || Math.abs(_v.x) > 1.2 || Math.abs(_v.y) > 1.2) { o.el.style.display = 'none'; return; }
  o.el.style.display = '';
  o.el.style.transform = 'translate(' + ((_v.x * 0.5 + 0.5) * VW).toFixed(1) + 'px,' + ((-_v.y * 0.5 + 0.5) * VH).toFixed(1) + 'px) translate(-50%,-100%)';
  o.el.style.opacity = op === undefined ? '' : op;
}
function sweepLabels() { for (const o of LB.values()) if (o.used !== frameNo && o.el.style.display !== 'none') o.el.style.display = 'none'; }
const FX = [];
let fxId = 0;
const SAY = {};

/* ================= API untuk game.js ================= */
let mode = 'menu', menuF = 0.7, view = 'start', curF = 0.7;
const PLAY_YAW = 0.62;
R.camYaw = PLAY_YAW;
R.menu = (f, v) => { mode = 'menu'; menuF = f; view = v || 'hub'; };
R.play = () => { mode = 'play'; camT.set(S.pl.x, 1, S.pl.z - 1); };
R.fx = (text, col, pos, delay) => { FX.push({id:fxId++, text, col, x:pos.x, y:pos.y, z:pos.z, t:-(delay || 0)}); };
R.catPos = () => ({x:catS.x, z:catS.z});
R.catPet = () => { catS.jump = 1; catS.wait = 4; catS.tx = catS.x; catS.tz = catS.z; };
R.say = (who, text) => { SAY[who] = {text, t:5.5}; };
R.confetti = () => {
  const cols = ['#f97316', '#facc15', '#22c55e', '#3b82f6', '#ec4899', '#a855f7'];
  for (let i = 0; i < 70; i++) {
    const d = document.createElement('i'); d.className = 'confetti';
    d.style.left = Math.random() * 100 + 'vw'; d.style.background = cols[i % cols.length];
    d.style.animationDuration = (1.8 + Math.random() * 1.8) + 's'; d.style.animationDelay = Math.random() * 0.5 + 's';
    document.body.appendChild(d); setTimeout(() => d.remove(), 4200);
  }
};
{
  const dom = renderer.domElement, ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  let down = null;
  dom.addEventListener('pointerdown', e => { down = {x:e.clientX, y:e.clientY}; });
  dom.addEventListener('pointerup', e => {
    if (!down) return;
    const d = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
    if (d > 14 || !S || S.phase !== 'jual' || !worldOn || padOpen || rakOpen || packOpen) return;
    ray.setFromCamera({x:e.clientX / VW * 2 - 1, y:-(e.clientY / VH) * 2 + 1}, camera);
    if (!ray.ray.intersectPlane(plane, hit)) return;
    S.pl.tx = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, hit.x)); S.pl.tz = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, hit.z));
    tapMark.position.x = S.pl.tx; tapMark.position.z = S.pl.tz; tapMark.material.opacity = 0.9; tapMark.scale.setScalar(1);
  });
}

/* ================= lingkungan per waktu ================= */
const SKY = [[0, '#ffb98a', '#ffe2c2'], [0.1, '#6fb7f2', '#d6eefc'], [0.6, '#5fa8ea', '#cde9fb'], [0.73, '#ff9e6b', '#ffd3a1'], [0.84, '#6a55a8', '#e39a8c'], [0.93, '#1d2556', '#3c4377'], [1.01, '#121838', '#272c55']];
const cA = new THREE.Color(), cB = new THREE.Color(), cT = new THREE.Color(), cH = new THREE.Color();
function skyAt(f) {
  let i = 0; while (i < SKY.length - 2 && f > SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1], k = sstep(0, 1, (f - a[0]) / (b[0] - a[0]));
  cT.set(a[1]).lerp(cB.set(b[1]), k); cH.set(a[2]).lerp(cA.set(b[2]), k);
}
const grey = new THREE.Color('#8a94a6');
const _dir = new THREE.Vector3();
function updateEnv(f, playing, tgt) {
  skyAt(f);
  const raining = playing && S && S.ev === 'hujan';
  if (raining) { cT.lerp(grey, 0.55); cH.lerp(grey, 0.5); }
  skyU.top.value.copy(cT); skyU.bot.value.copy(cH);
  scene.fog.color.copy(cH);
  scene.fog.near = raining ? 45 : 90; scene.fog.far = raining ? 180 : 300;
  const night = sstep(0.78, 0.95, f), dawn = 1 - sstep(0, 0.1, f), dusk = sstep(0.62, 0.8, f);
  const ang = lerp(Math.PI * 0.9, Math.PI * 0.1, Math.min(1, f / 0.86));
  const el = Math.sin(Math.min(1, f / 0.86) * Math.PI);
  _dir.set(Math.cos(ang) * 0.8, 0.3 + el * 0.95, 0.5).normalize();
  if (night > 0.5) _dir.set(-0.35, 0.8, 0.5).normalize();
  sun.position.copy(tgt).addScaledVector(_dir, 70); sun.target.position.copy(tgt);
  sun.intensity = lerp(lerp(3.4, 2.2, Math.max(dawn, dusk)), 0.5, night) * (raining ? 0.35 : 1);
  sun.color.set(night > 0.5 ? '#9fb4ff' : Math.max(dawn, dusk) > 0.3 ? '#ffbf80' : '#fff2d8');
  hemi.intensity = lerp(1.05, 0.45, night) * (raining ? 0.85 : 1);
  hemi.color.copy(cH).lerp(cA.set('#ffffff'), 0.4);
  hemi.groundColor.set(night > 0.5 ? '#2b3550' : '#7a8f52');
  sunDisc.position.copy(camera.position).addScaledVector(_dir.set(Math.cos(ang) * 0.8, 0.1 + el * 0.7, -0.6).normalize(), 520); sunDisc.lookAt(camera.position);
  sunDisc.visible = night < 0.4 && !raining;
  sunDisc.material.color.set(Math.max(dawn, dusk) > 0.3 ? '#ffb36b' : '#fff3b0');
  moonDisc.position.copy(camera.position).add(_dir.set(-140, 260, -400)); moonDisc.lookAt(camera.position); moonDisc.visible = night > 0.3 && !raining;
  stars.position.copy(camera.position); sky.position.copy(camera.position);
  stars.material.opacity = raining ? 0 : night;
  const power = !(playing && S && S.ev === 'listrik');
  const lit = Math.max(night, sstep(0.66, 0.82, f) * 0.6) * (power ? 1 : 0);
  bulbMat.emissiveIntensity = lit * 2.2;
  fairy.forEach((m, i) => m.emissiveIntensity = lit * (0.8 + 0.8 * Math.max(0, Math.sin(T * 3 + i * 1.6))));
  lampK.intensity = lit * 16; lampA.intensity = lit * 8;
  renderer.toneMappingExposure = lerp(1.05, 1.25, night);
  rain.visible = raining;
  SFX.rain(raining && mode === 'play');
  return night;
}

/* ================= update tiap frame ================= */
let T = 0, last = performance.now(), stockT = 0, ambT = 3;
const camT = new THREE.Vector3(15, 1.5, -2), camP = new THREE.Vector3(30, 20, 30), camLook = new THREE.Vector3(15, 1.5, -2);
let camYawCur = PLAY_YAW;
function stationsSafe() { try { return S && S.phase === 'jual' ? stations() : {}; } catch (e) { return {}; } }
function setParcel(p, oid) {
  const o = typeof orderById === 'function' ? orderById(oid) : null;
  const bag = o && o.pk === 'plastik';
  p.userData.box.visible = !bag; p.userData.bag.visible = bag;
}
function updateWorld(dt, playing, night) {
  riceTime.value = T;
  PALMS.forEach(p => { p.crown.rotation.z = Math.sin(T * 0.9 + p.seed) * 0.06; p.crown.rotation.x = Math.sin(T * 0.7 + p.seed) * 0.04; });
  clouds.forEach(c => { c.g.position.x += c.sp * dt; if (c.g.position.x > 200) c.g.position.x = -110; });
  const hasS = !!S;
  if (playing) {
    const inside = S.pl.z < 0.9 && S.pl.x > -1 && S.pl.x < 31, side = S.pl.z < 2.15 || S.pl.z > 8.4;
    player.position.set(S.pl.x, inside ? 0.16 : side ? 0.1 : 0.04, S.pl.z);
    turnTo(player, S.pl.a, dt * 12);
    anim(player, S.pl.ph, S.pl.mv, T, 0, S.hand.length ? 'carry' : null);
    handParcels.forEach((p, i) => { p.visible = i < S.hand.length; if (p.visible) setParcel(p, S.hand[i]); });
    roofG.visible = !(S.pl.z < 3.4 && S.pl.x > -2.5 && S.pl.x < 32.5);
  } else {
    roofG.visible = true;
    if (view === 'night') { player.position.set(3.0, -0.38, 1.4); player.rotation.y = 0; anim(player, 0, false, T, 1, 'sit'); }
    else { player.position.set(15, 0.16, -2.2); player.rotation.y = view === 'start' ? 0.5 : 0.3; anim(player, 0, false, T, 0, null); }
    handParcels.forEach(p => p.visible = false);
  }
  stockT -= dt;
  if (stockT <= 0) {
    stockT = 0.2;
    PIDS.forEach((id, r) => {
      const open = hasS ? unlocked(id) : r < 1;
      const n = hasS ? (open ? Math.min(6, S.stock[id]) : 0) : 5;
      stockSlots[r].forEach((m, k) => m.visible = k < n);
    });
    const ob = hasS ? S.outbox.length : 0;
    outboxSlots.forEach((m, i) => { m.visible = i < ob; if (m.visible) setParcel(m, S.outbox[i]); });
    for (const k in UPV) UPV[k].visible = hasS && !!S.up[k];
    kurirZone.visible = hasS && pickupOn();
    const sp = hasS ? S.sup : {plastik:20, kardus:5, bubble:5};
    supMesh.plastik.scale.y = Math.max(0.001, Math.min(0.5, sp.plastik * 0.008)); supMesh.plastik.position.y = 0.38 + supMesh.plastik.scale.y / 2; supMesh.plastik.visible = sp.plastik > 0;
    supMesh.kardus.scale.y = Math.max(0.001, Math.min(0.55, sp.kardus * 0.03)); supMesh.kardus.position.y = 0.38 + supMesh.kardus.scale.y / 2; supMesh.kardus.visible = sp.kardus > 0;
    supMesh.bubble.visible = sp.bubble > 0;
    const m = hasS && S.phase === 'jual' ? clockMin() : Math.round(480 + menuF * 540);
    if (m !== clockShown) { clockShown = m; drawClock(m); }
    if (hasS && S.day !== dayShown) { dayShown = S.day; drawCal(S.day); }
  }
  if (UPV.kipas.visible) UPV.kipas.userData.bl.rotation.z += dt * 18;
  padScreenMat.emissiveIntensity = playing && S.chats.length ? (Math.sin(T * 10) > 0 ? 1.6 : 0.6) : 0.3 + night * 0.5;
  anim(bapak, 0, false, T, 2, 'sit');
  const sip = (T % 9) < 1.4;
  bapak.userData.armR.rotation.x = lerp(bapak.userData.armR.rotation.x, sip ? -2.0 : -0.5, dt * 6);
  bapak.userData.head.rotation.y = Math.sin(T * 0.4) * 0.3;
  anim(staff, 0, false, T, 5, null);
  staff.userData.armR.rotation.x = Math.sin(T * 3) * 0.4 - 0.6;
  const agenClosed = playing ? S.t >= DAY * AGEN_CLOSE : view === 'night';
  shutter.visible = agenClosed; staff.visible = !agenClosed;
  const qn = playing ? S.queue : agenClosed ? 0 : 2;
  queueP.forEach((q, i) => {
    const on = i < qn, tx = 74 - i * 1.15, tz = i === 0 ? 0.5 : 0.75;
    if (on && !q.on) { q.on = true; q.leaving = false; q.x = tx - 6; q.z = 4.5; q.m.visible = true; }
    if (!on && q.on) { q.on = false; q.leaving = true; }
    if (q.leaving) {
      q.z += dt * 2.5; q.x += dt * 2; q.ph += dt * 8; anim(q.m, q.ph, true, T, i, null); q.m.rotation.y = 0.6;
      if (q.z > 7.5) { q.leaving = false; q.m.visible = false; }
    } else if (q.on) {
      const dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz), mv = d > 0.05;
      if (mv) { const s = Math.min(d, dt * 2.6); q.x += dx / d * s; q.z += dz / d * s; q.ph += s * 1.7; turnTo(q.m, Math.atan2(dx, dz), dt * 8); }
      else turnTo(q.m, i === 0 ? Math.PI : Math.PI / 2, dt * 5);
      anim(q.m, q.ph, mv, T, i * 1.7, null);
    }
    q.m.position.set(q.x, 0.1, q.z);
  });
  walkers.forEach((w, i) => {
    w.x += w.dir * w.sp * dt; w.ph += w.sp * dt * 1.7;
    if (w.x < 34) w.dir = 1; if (w.x > 61) w.dir = -1;
    w.m.position.set(w.x, 0.1, w.z); turnTo(w.m, w.dir > 0 ? Math.PI / 2 : -Math.PI / 2, dt * 6);
    anim(w.m, w.ph, true, T, i, null);
  });
  passBikes.forEach(b => {
    b.x += b.dir * b.sp * dt;
    if (b.x > 125) { b.x = -30; b.horn = false; } if (b.x < -30) { b.x = 125; b.horn = false; }
    b.m.position.set(b.x, 0.04 + Math.abs(Math.sin(T * 9)) * 0.02, b.z); b.m.rotation.y = b.dir > 0 ? 0 : Math.PI;
    anim(b.m.userData.rider, 0, false, T, 0, 'ride');
    if (playing && !b.horn && Math.abs(b.x - S.pl.x) < 9) { b.horn = true; SFX.moto(); }
  });
  const cur = playing && pickupOn() ? S.couriers : [];
  cBikes.forEach(b => { if (b.id !== null && !cur.find(c => c.id === b.id)) { b.id = null; b.tx = 130; } });
  cur.forEach((c, i) => {
    let b = cBikes.find(x => x.id === c.id);
    if (!b) { b = cBikes.find(x => x.id === null && !x.m.visible) || cBikes.find(x => x.id === null); b.id = c.id; b.x = 105; b.m.visible = true; }
    b.tx = 35.8 + i * 2.4; b.c = c;
  });
  cBikes.forEach((b, i) => {
    if (!b.m.visible) return;
    const dx = b.tx - b.x;
    b.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 14);
    b.m.position.set(b.x, 0.04, 3.1 + (b.id === null ? 1.6 : 0));
    b.m.rotation.y = dx > 0.1 ? 0 : Math.PI;
    anim(b.m.userData.rider, 0, false, T, i, 'ride');
    if (b.id === null && b.x > 120) b.m.visible = false;
  });
  const w = playing ? S.walk : null;
  if (w !== wiState.ref) {
    wiState.ref = w;
    walkIn.forEach(m => m.visible = false);
    if (w) { wiState.m = walkIn[w.look % walkIn.length]; wiState.m.visible = true; wiState.x = 19.5 + w.side * 17; wiState.z = 4.6; }
    else wiState.m = null;
  }
  if (w && wiState.m) {
    let gx = w.st === 'leave' ? 19.5 - w.side * 22 : 19.5, gz = w.st === 'leave' ? 4.6 : 1.35;
    if (w.st !== 'leave' && Math.abs(wiState.x - 19.5) > 0.3) gz = 4.6;
    if (w.st === 'leave' && wiState.z < 4.4) gx = wiState.x;
    const dx = gx - wiState.x, dz = gz - wiState.z, d = Math.hypot(dx, dz), mv = d > 0.05;
    if (mv) { const s = Math.min(d, dt * 5.2); wiState.x += dx / d * s; wiState.z += dz / d * s; wiState.ph += s * 1.7; turnTo(wiState.m, Math.atan2(dx, dz), dt * 10); }
    else turnTo(wiState.m, Math.PI, dt * 8);
    wiState.m.position.set(wiState.x, 0.08, wiState.z);
    anim(wiState.m, wiState.ph, mv, T, 3, null);
  }
  {
    const c = catS, u = cat.userData;
    if (c.jump > 0) c.jump = Math.max(0, c.jump - dt * 2);
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
    let mv = false;
    if (!playing && view === 'night') { c.x = 2.2; c.z = 2.4; cat.rotation.y = 1.2; }
    else if (d > 0.08) { const s = Math.min(d, dt * 1.5); c.x += dx / d * s; c.z += dz / d * s; c.ph += s * 9; mv = true; turnTo(cat, Math.atan2(dx, dz), dt * 6); }
    else { c.wait -= dt; if (c.wait <= 0) { c.wait = rnd(2, 6); c.tx = rnd(4, 38); c.tz = rnd(1.4, 2.0); if (Math.random() < 0.3) c.tz = rnd(2.6, 6.8); } }
    cat.position.set(c.x, (c.z < 2.15 ? 0.1 : 0.04) + Math.sin(c.jump * Math.PI) * 0.6, c.z);
    u.legs.forEach((l, i) => l.rotation.x = mv ? Math.sin(c.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 : 0);
    u.tail.rotation.x = -0.7 + Math.sin(T * 3) * 0.25;
    u.tail.rotation.z = Math.sin(T * 2.2) * 0.4;
  }
  chickens.forEach((c, i) => {
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), u = c.m.userData;
    if (d > 0.05) { const s = Math.min(d, dt * 1.2); c.x += dx / d * s; c.z += dz / d * s; turnTo(c.m, Math.atan2(dx, dz), dt * 8); u.h.rotation.x = 0; u.b.position.y = Math.abs(Math.sin(T * 14 + i)) * 0.04; }
    else { c.wait -= dt; u.h.rotation.x = Math.max(0, Math.sin(T * 7 + i * 2)) * 1.0; if (c.wait <= 0) { c.wait = rnd(1.5, 4); c.tx = rnd(42, 61); c.tz = rnd(-1.2, 1.4); if (playing && Math.abs(c.x - S.pl.x) < 8 && Math.random() < 0.3) SFX.cluck(); } }
    c.m.position.set(c.x, c.z > 0.9 ? 0.1 : 0, c.z);
  });
  anim(kid, 0, false, T, 4, 'kite');
  kite.position.set(42 + Math.sin(T * 0.35) * 3, 15 + Math.sin(T * 0.8) * 1.3, -17 + Math.cos(T * 0.3) * 1.5);
  kite.rotation.z = Math.sin(T * 1.3) * 0.25; kite.rotation.y = 0.5;
  {
    const a = {x:46.5, y:1.7, z:-4.45}, b = kite.position, arr = kiteLine.geometry.attributes.position;
    for (let i = 0; i < 12; i++) { const t = i / 11; arr.setXYZ(i, lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * 2.2, lerp(a.z, b.z, t)); }
    arr.needsUpdate = true;
  }
  if (rain.visible) {
    const cx = camT.x, cz = camT.z;
    for (let i = 0; i < RAIN_N; i++) {
      const d = rainD[i]; d[1] -= dt * 26; if (d[1] < 0) { d[1] = rnd(20, 26); d[0] = rnd(-32, 32); d[2] = rnd(-26, 20); }
      const x = cx + d[0], z = cz + d[2];
      rainPos[i * 6] = x; rainPos[i * 6 + 1] = d[1]; rainPos[i * 6 + 2] = z;
      rainPos[i * 6 + 3] = x - 0.08; rainPos[i * 6 + 4] = d[1] + 0.7; rainPos[i * 6 + 5] = z;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }
  const st = stationsSafe();
  if (playing && near && st[near]) {
    const s = st[near], r = (s.r || 2.1) * 0.62 * (1 + Math.sin(T * 6) * 0.06);
    ring.visible = true; ring.position.x = s.x; ring.position.z = s.z; ring.scale.setScalar(r);
  } else ring.visible = false;
  const ht = playing && S.lv <= 1 ? hintTarget() : null;
  if (ht && ht !== near && st[ht]) { arrow.visible = true; arrow.position.set(st[ht].x, 3.7 + Math.sin(T * 5) * 0.25, st[ht].z); arrow.rotation.y += dt * 2; }
  else arrow.visible = false;
  if (tapMark.material.opacity > 0) { tapMark.material.opacity = Math.max(0, tapMark.material.opacity - dt * 1.5); tapMark.scale.multiplyScalar(1 + dt * 0.8); }
}

function camOffset(yaw, pitch, dist) { return new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); }
function updateCamera(dt, playing) {
  const portrait = VW / VH < 0.85;
  let yaw, pitch, dist;
  if (playing) {
    camT.lerp(_v.set(Math.max(-1, Math.min(85, S.pl.x)), 1.0, S.pl.z - 0.6), Math.min(1, dt * 6));
    yaw = PLAY_YAW; pitch = 0.86; dist = portrait ? 34 : 25;
    camLook.copy(camT);
    camYawCur = yaw;
    camP.copy(camT).add(camOffset(yaw, pitch, dist));
    camera.position.lerp(camP, Math.min(1, dt * 8));
  } else {
    let t;
    if (view === 'start') { const x = 28 + Math.sin(T * 0.045) * 22; t = [x, 1.5, -1]; yaw = 0.55; pitch = 0.6; dist = 52; }
    else if (view === 'story') { t = [15, 2.2, -1]; yaw = 0.4 + Math.sin(T * 0.08) * 0.08; pitch = 0.36; dist = 42; }
    else if (view === 'night') { t = [5, 1.4, 0.6]; yaw = 0.42 + Math.sin(T * 0.06) * 0.06; pitch = 0.3; dist = 24; }
    else { t = [15, 2, -1]; yaw = 0.42 + Math.sin(T * 0.07) * 0.1; pitch = 0.42; dist = 50; }
    if (portrait) dist *= 1.45;
    camT.set(...t);
    camP.copy(camT).add(camOffset(yaw, pitch, dist));
    camera.position.lerp(camP, Math.min(1, dt * 1.6));
    camLook.lerp(camT, Math.min(1, dt * 1.6));
  }
  R.camYaw = camYawCur;
  const fov = portrait ? 40 : 32;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.lookAt(camLook);
}

function updateLabels(dt, playing) {
  frameNo++;
  if (playing) {
    const st = stationsSafe();
    for (const k in st) {
      const s = st[k];
      if (s.small && near !== k) continue;
      const y = k === 'agen' ? 4.4 : k === 'bapak' ? 2.6 : k === 'kucing' ? 1.1 : 3.2;
      label('st-' + k, 'st' + (near === k ? ' on' : ''), s.l, s.x, y, s.z);
    }
    const pl = S.pl;
    const carry = Object.keys(S.carry).filter(k => S.carry[k] > 0).map(k => (S.carry[k] > 1 ? S.carry[k] + '×' : '') + PID[k].e).join(' ');
    const chn = S.chats.length ? '<span style="color:#dc2626">💬' + S.chats.length + '</span>' : '';
    if (carry || chn) label('pl', 'bub', chn + (chn && carry ? ' ' : '') + carry, pl.x, 2.75 + (S.hand.length ? 0.35 * Math.min(3, S.hand.length) : 0), pl.z);
    if (S.agenWait > 0) label('agw', 'tag', '⏳ antri ' + Math.ceil(S.agenWait) + 's<div class="pb"><i style="width:' + Math.round((1 - S.agenWait / S.agenMax) * 100) + '%;background:#16a34a"></i></div>', pl.x, 3.8, pl.z);
    const nb = byStatus('baru').length;
    if (nb) label('meja', 'bub', '📝' + nb, 12.5, 2.4 + Math.sin(T * 4) * 0.08, -4.6);
    if (S.queue && S.t < DAY * AGEN_CLOSE) label('q', 'tag', 'antrean ' + S.queue, 70.5, 2.5, 1.2);
    if (S.t >= DAY * AGEN_CLOSE) label('tutup', 'shut', 'TUTUP', 74, 4.0, 0);
    if (near === 'rak') label('rakinfo', 'tag', UP().map(p => p.e + S.stock[p.id]).join(' '), 5.5, 4.35, -5.6);
    if (S.outbox.length) label('ob', 'tag', '📦 ' + S.outbox.length + ' siap', 26, 2.0, -5.4);
    const w = S.walk;
    if (w && wiState.m) {
      if (w.st === 'wait') { const k = w.pat / w.patMax; label('wi', 'bub', PID[w.pid].e + ' <small>' + w.name + '</small><div class="pb"><i style="width:' + Math.round(k * 100) + '%;background:' + (k < 0.3 ? '#dc2626' : k < 0.6 ? '#f59e0b' : '#16a34a') + '"></i></div>', wiState.x, 2.75, wiState.z); }
      else if (w.st === 'leave' && w.mood) label('wi', 'bub', w.mood === 'happy' ? '😊' : '😞', wiState.x, 2.75, wiState.z);
    }
    cBikes.forEach((b, i) => { if (b.id !== null && b.c && b.m.visible) { const k = Math.max(0, b.c.wait / 45); label('cb' + i, 'tag', b.c.name + '<div class="pb"><i style="width:' + Math.round(k * 100) + '%;background:' + (b.c.wait < 10 ? '#dc2626' : '#16a34a') + '"></i></div>', b.x, 2.9, 3.1); } });
    if (!SAY.bapak && Math.random() < dt / 30 && Math.hypot(pl.x - 2, pl.z - 2) < 12) SAY.bapak = {text:pick(['Laris, Nak?', 'Ngopi dulu sini...', 'Jangan lupa makan, ya.', 'Agen tutup setengah lima lho!', 'Paketnya banyak, alhamdulillah.']), t:3.5};
  }
  for (const k in SAY) {
    const s = SAY[k]; s.t -= dt;
    if (s.t <= 0) { delete SAY[k]; continue; }
    if (k === 'bapak') label('say-bapak', 'say', '👴 ' + s.text, 1.35, 2.5, 1.4, Math.min(1, s.t * 2));
  }
  for (let i = FX.length - 1; i >= 0; i--) {
    const e = FX[i]; e.t += dt;
    if (e.t >= 1.5) { FX.splice(i, 1); continue; }
    if (e.t < 0) continue;
    label('fx' + e.id, 'fx', '<span style="color:' + e.col + '">' + e.text + '</span>', e.x, e.y + e.t * 1.3, e.z, Math.max(0, Math.min(1, 1.6 - e.t)));
  }
  sweepLabels();
}
function ambient(dt, f, playing) {
  ambT -= dt;
  if (ambT <= 0) {
    ambT = rnd(2.5, 6);
    if (f < 0.72 && !(playing && S.ev === 'hujan')) SFX.bird();
    else if (f > 0.8) { SFX.cricket(); ambT = rnd(1, 2.5); }
  }
  SFX.music(dt, f > 0.85 ? 'night' : 'day');
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
  if (typeof worldStep === 'function') worldStep(dt);
  const playing = mode === 'play' && !!S && S.phase === 'jual';
  const f = playing ? Math.min(1, S.t / DAY) : menuF;
  curF += (f - curF) * Math.min(1, dt * (playing ? 4 : 1.2));
  const night = updateEnv(curF, playing, camT);
  updateWorld(dt, playing, night);
  updateCamera(dt, playing);
  updateLabels(dt, playing);
  ambient(dt, curF, playing);
  renderer.render(scene, camera);
}
function onResize() {
  VW = innerWidth; VH = innerHeight;
  renderer.setSize(VW, VH);
  camera.aspect = VW / VH; camera.updateProjectionMatrix();
}
addEventListener('resize', onResize);
R.ready = true;
R.debug = {scene, renderer, camera, info:() => renderer.info.render};
requestAnimationFrame(loop);
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
  [texToko, texAgen, texKurir, texArah, texSiap, texPromo, texTutup].forEach(x => x.redraw(x.draw));
  clockShown = -1; dayShown = -1;
});
boot();
