/* Olshop Simulator 3D: dunia kampung low-poly (Three.js).
   Semua model dibuat prosedural dari box, silinder, dan kerucut. Tidak ada aset eksternal.
   Membaca state game (S, near, stations, dll dari src/game.js) dan tidak mengubah aturan main. */
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const R = window.R = {};
const isMobile = matchMedia('(pointer:coarse)').matches;
const container = document.getElementById('gl');
const labelsEl = document.getElementById('labels');
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);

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
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.5, 700);
camera.position.set(20, 9, 22);
scene.fog = new THREE.Fog(0xcdeeff, 70, 230);

/* ================= helper material & geometri ================= */
const matCache = new Map();
function mat(c, o) {
  const key = c + (o ? JSON.stringify(o) : '');
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial(Object.assign({color:c, flatShading:true}, o || {}));
    m.userData.plain = true;
    matCache.set(key, m);
  }
  return m;
}
const VC = new THREE.MeshLambertMaterial({vertexColors:true, flatShading:true});
const VCT = new Map();
function vcT(op) { if (!VCT.has(op)) VCT.set(op, new THREE.MeshLambertMaterial({vertexColors:true, flatShading:true, transparent:true, opacity:op, depthWrite:false})); return VCT.get(op); }
const VCD = new THREE.MeshLambertMaterial({vertexColors:true, flatShading:true, side:THREE.DoubleSide});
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
function cyl(rt, rb, h, seg, c, x, y, z, parent) { return mesh(cg('c' + rt + rb + h + seg, () => new THREE.CylinderGeometry(rt, rb, h, seg)), c, x, y, z, parent); }
function cone(r, h, seg, c, x, y, z, parent) { return mesh(cg('k' + r + h + seg, () => new THREE.ConeGeometry(r, h, seg)), c, x, y, z, parent); }
function ball(r, det, c, x, y, z, parent) { return mesh(cg('i' + r + det, () => new THREE.IcosahedronGeometry(r, det)), c, x, y, z, parent); }
function prism(w, h, d) { /* atap pelana */
  return cg('p' + w + h + d, () => {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, {depth:d, bevelEnabled:false}); g.translate(0, 0, -d / 2); return g;
  });
}
/* gabungkan mesh di bawah root jadi sedikit draw call (warna jadi vertex color) */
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
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return {t, c, g, draw, redraw(fn) { g.clearRect(0, 0, w, h); fn(g, w, h); t.needsUpdate = true; }};
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
function signPlane(w, h, tex, x, y, z, parent, ry) {
  const m = new THREE.Mesh(cg('pl' + w + h, () => new THREE.PlaneGeometry(w, h)), new THREE.MeshLambertMaterial({map:tex}));
  m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.receiveShadow = true;
  parent.add(m); return m;
}
const FONT = '"Baloo 2", Nunito, system-ui, sans-serif';

/* ================= langit, cahaya ================= */
const skyU = {top:{value:new THREE.Color('#6fb8ff')}, bot:{value:new THREE.Color('#d5efff')}};
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), new THREE.ShaderMaterial({
  side:THREE.BackSide, depthWrite:false, fog:false, uniforms:skyU,
  vertexShader:'varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader:'uniform vec3 top; uniform vec3 bot; varying float vY; void main(){ gl_FragColor = vec4(mix(bot, top, smoothstep(-0.02, 0.45, vY)), 1.);\n#include <colorspace_fragment>\n}'
}));
sky.renderOrder = -1;
scene.add(sky);
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(14, 20), new THREE.MeshBasicMaterial({color:'#fff3b0', fog:false}));
const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(9, 20), new THREE.MeshBasicMaterial({color:'#f1f5ff', fog:false}));
scene.add(sunDisc, moonDisc);
const starGeo = new THREE.BufferGeometry();
{
  const a = [];
  for (let i = 0; i < 500; i++) { const th = Math.random() * TAU, ph = rnd(0.12, 1.4); a.push(Math.cos(th) * Math.cos(ph) * 450, Math.sin(ph) * 450, Math.sin(th) * Math.cos(ph) * 450); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
}
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({color:'#ffffff', size:2.2, sizeAttenuation:false, transparent:true, opacity:0, fog:false, depthWrite:false}));
scene.add(stars);

const hemi = new THREE.HemisphereLight(0xdff3ff, 0x6b8f3a, 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
Object.assign(sun.shadow.camera, {left:-28, right:28, top:28, bottom:-28, near:1, far:140});
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
const lampK = new THREE.PointLight(0xffb057, 0, 30, 1.1); lampK.position.set(15, 3.7, -2.4); scene.add(lampK);
const lampA = new THREE.PointLight(0xffd08a, 0, 18, 1.1); lampA.position.set(74, 3.2, 0.8); scene.add(lampA);
const bulbMat = new THREE.MeshLambertMaterial({color:'#fff3c4', emissive:'#ffcf6b', emissiveIntensity:0});
const fairy = ['#ef4444', '#facc15', '#22c55e', '#3b82f6'].map(c => new THREE.MeshLambertMaterial({color:c, emissive:c, emissiveIntensity:0}));

/* ================= tekstur papan ================= */
const texTokoku = canvasTex(512, 128, (g, w, h) => {
  g.fillStyle = '#fff7ed'; rrect(g, 4, 4, w - 8, h - 8, 26); g.fill();
  g.lineWidth = 8; g.strokeStyle = '#9a3f22'; g.stroke();
  g.fillStyle = '#f97316'; g.font = '800 70px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('🛍 TOKOKU', w / 2, 56);
  g.fillStyle = '#7a3f12'; g.font = '700 22px ' + FONT; g.fillText('olshop · kirim paket · barang ready', w / 2, 102);
});
const texAgen = canvasTex(512, 96, (g, w, h) => {
  g.fillStyle = '#1d4ed8'; rrect(g, 0, 0, w, h, 18); g.fill();
  g.fillStyle = '#fff'; g.font = '800 54px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('📦 AGEN PAKET', w / 2, 50);
});
const texKurir = canvasTex(256, 96, (g, w, h) => {
  g.fillStyle = '#fde047'; rrect(g, 0, 0, w, h, 16); g.fill(); g.lineWidth = 6; g.strokeStyle = '#a16207'; g.stroke();
  g.fillStyle = '#713f12'; g.font = '800 46px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🛵 KURIR', w / 2, 50);
});
const texArah = canvasTex(256, 96, (g, w, h) => {
  g.fillStyle = '#fff'; rrect(g, 0, 0, w, h, 14); g.fill(); g.lineWidth = 6; g.strokeStyle = '#7a5230'; g.stroke();
  g.fillStyle = '#c2410c'; g.font = '800 40px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Agen Paket →', w / 2, 50);
});
const texSiap = canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = '#16a34a'; rrect(g, 0, 0, w, h, 12); g.fill();
  g.fillStyle = '#fff'; g.font = '800 34px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SIAP KIRIM', w / 2, 34);
});
const texPromo = canvasTex(128, 170, (g, w, h) => {
  g.fillStyle = '#fde68a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#dc2626'; g.font = '800 34px ' + FONT; g.textAlign = 'center'; g.fillText('PROMO', w / 2, 46);
  g.fillStyle = '#7a3f12'; g.font = '800 46px ' + FONT; g.fillText('12.12', w / 2, 100);
  g.font = '700 20px ' + FONT; g.fillText('gratis ongkir*', w / 2, 140);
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
    g.fillStyle = '#f6e4bf'; g.fillRect(0, 0, w, w);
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
  texCal.redraw((g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#dc2626'; g.fillRect(0, 0, w, 44);
    g.fillStyle = '#fff'; g.font = '800 30px ' + FONT; g.textAlign = 'center'; g.fillText('HARI', w / 2, 33);
    g.fillStyle = '#2b2118'; g.font = '800 84px ' + FONT; g.fillText(String(d), w / 2, 136);
  });
}
drawClock(480); drawCal(1);
const floorTex = canvasTex(64, 64, (g) => {
  g.fillStyle = '#efdcb5'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#e2c793'; g.fillRect(0, 0, 32, 32); g.fillRect(32, 32, 32, 32);
  g.strokeStyle = 'rgba(120,80,40,.18)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64);
});
floorTex.t.wrapS = floorTex.t.wrapT = THREE.RepeatWrapping; floorTex.t.repeat.set(8, 2); floorTex.t.magFilter = THREE.NearestFilter;

/* ================= karakter ================= */
function person(o) {
  o = o || {};
  const g = new THREE.Group();
  const skin = o.skin || '#f1c27d', shirt = o.shirt || '#f97316', pants = o.pants || '#3b4a6b', shoe = o.shoe || '#3a2a1e';
  const hipY = 0.8;
  const leg = x => {
    const p = new THREE.Group(); p.userData.pivot = true; p.position.set(x, hipY, 0);
    box(0.25, 0.72, 0.27, pants, 0, -0.36, 0, p);
    box(0.27, 0.12, 0.38, shoe, 0, -0.75, 0.05, p);
    g.add(p); return compact(p);
  };
  const legL = leg(-0.15), legR = leg(0.15);
  const body = new THREE.Group(); body.userData.pivot = true; body.position.y = hipY; g.add(body);
  box(0.68, 0.82, 0.42, shirt, 0, 0.41, 0, body);
  if (o.sarong) box(0.74, 0.55, 0.48, o.sarong, 0, 0.02, 0, body);
  if (o.apron) box(0.52, 0.62, 0.05, o.apron, 0, 0.33, 0.225, body);
  if (o.bag) { box(0.09, 0.95, 0.05, o.bag, 0.14, 0.5, 0.225, body); box(0.32, 0.3, 0.14, o.bag, -0.38, 0.16, 0.12, body); }
  if (o.vest) { box(0.7, 0.6, 0.44, o.vest, 0, 0.5, 0, body); }
  const arm = x => {
    const p = new THREE.Group(); p.userData.pivot = true; p.position.set(x, 0.74, 0);
    box(0.2, 0.34, 0.22, o.sleeve || shirt, 0, -0.14, 0, p);
    box(0.16, 0.42, 0.18, skin, 0, -0.5, 0, p);
    body.add(p); return p;
  };
  const armL = arm(-0.44), armR = arm(0.44);
  if (o.hold) cyl(0.09, 0.08, 0.2, 8, o.hold, 0, -0.76, 0.08, armR);
  compact(armL); compact(armR);
  const head = new THREE.Group(); head.position.y = 0.84; body.add(head);
  box(0.52, 0.5, 0.48, skin, 0, 0.25, 0, head);
  box(0.07, 0.1, 0.02, '#1f1a17', -0.12, 0.28, 0.245, head);
  box(0.07, 0.1, 0.02, '#1f1a17', 0.12, 0.28, 0.245, head);
  box(0.09, 0.05, 0.02, '#f4a3a3', -0.18, 0.17, 0.243, head);
  box(0.09, 0.05, 0.02, '#f4a3a3', 0.18, 0.17, 0.243, head);
  box(0.12, 0.03, 0.02, '#9a4a3a', 0, 0.12, 0.245, head);
  if (o.hijab) {
    const h = o.hijab;
    box(0.6, 0.16, 0.56, h, 0, 0.56, -0.01, head);
    box(0.6, 0.56, 0.12, h, 0, 0.3, -0.25, head);
    box(0.07, 0.52, 0.52, h, -0.29, 0.28, 0, head);
    box(0.07, 0.52, 0.52, h, 0.29, 0.28, 0, head);
    box(0.7, 0.22, 0.56, h, 0, -0.04, 0, head);
    box(0.74, 0.3, 0.5, h, 0, -0.22, 0, head);
  } else if (!o.bald) {
    const h = o.hair || '#2b1d12';
    box(0.56, 0.14, 0.52, h, 0, 0.55, -0.01, head);
    box(0.56, 0.38, 0.1, h, 0, 0.36, -0.23, head);
    box(0.56, 0.08, 0.06, h, 0, 0.47, 0.22, head);
    if (o.long) box(0.56, 0.6, 0.1, h, 0, 0.12, -0.26, head);
  }
  if (o.peci) box(0.5, 0.18, 0.46, '#1c1917', 0, 0.6, 0, head);
  if (o.cap) { box(0.57, 0.16, 0.53, o.cap, 0, 0.6, 0, head); box(0.5, 0.05, 0.28, o.cap, 0, 0.54, 0.36, head); }
  if (o.helmet) { box(0.64, 0.44, 0.6, o.helmet, 0, 0.42, -0.03, head); box(0.52, 0.16, 0.04, '#1f2937', 0, 0.34, 0.27, head); }
  if (o.caping) cone(0.62, 0.32, 8, '#d6b56d', 0, 0.68, 0, head);
  if (o.mustache) box(0.24, 0.05, 0.03, '#e5e7eb', 0, 0.18, 0.25, head);
  compact(body);
  g.userData = {legL, legR, armL, armR, body, hipY, head};
  if (o.scale) g.scale.setScalar(o.scale);
  return g;
}
function anim(p, ph, mv, t, seed, pose) {
  const u = p.userData, sw = mv ? Math.sin(ph) * 0.75 : 0;
  if (pose === 'sit' || pose === 'ride') {
    u.legL.rotation.x = u.legR.rotation.x = pose === 'ride' ? -1.25 : -1.5;
    u.body.position.y = u.hipY + Math.sin(t * 1.5 + seed) * 0.012;
  } else {
    u.legL.rotation.x = sw; u.legR.rotation.x = -sw;
    u.body.position.y = u.hipY + (mv ? Math.abs(Math.sin(ph)) * 0.09 : Math.sin(t * 2 + seed) * 0.015);
  }
  if (pose === 'carry' || pose === 'ride') { u.armL.rotation.x = u.armR.rotation.x = pose === 'ride' ? -1.1 : -1.25; }
  else if (pose === 'kite') { u.armR.rotation.x = -2.3 + Math.sin(t * 2) * 0.15; u.armL.rotation.x = -0.4; }
  else if (pose === 'sit') { u.armL.rotation.x = -0.3; }
  else { u.armL.rotation.x = -sw * 0.8; u.armR.rotation.x = sw * 0.8; }
}
function turnTo(o, a, k) { let d = a - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * Math.min(1, k); }

function bike(col, rider, boxCol) {
  const g = new THREE.Group(), fr = new THREE.Group(); g.add(fr);
  for (const x of [-0.72, 0.72]) {
    const w = cyl(0.36, 0.36, 0.14, 10, '#1f2937', x, 0.36, 0, fr); w.rotation.x = Math.PI / 2;
    const hb = cyl(0.15, 0.15, 0.16, 8, '#9ca3af', x, 0.36, 0, fr); hb.rotation.x = Math.PI / 2;
  }
  box(1.1, 0.32, 0.36, col, 0.05, 0.74, 0, fr);
  box(0.32, 0.72, 0.42, col, 0.62, 0.88, 0, fr);
  box(0.75, 0.14, 0.38, '#111827', -0.2, 0.97, 0, fr);
  box(0.08, 0.08, 0.8, '#111827', 0.72, 1.3, 0, fr);
  box(0.06, 0.16, 0.2, '#fde68a', 0.8, 1.08, 0, fr);
  box(0.55, 0.06, 0.36, '#374151', 0.25, 0.5, 0, fr);
  if (boxCol) { box(0.62, 0.55, 0.62, boxCol, -0.7, 1.3, 0, fr); box(0.64, 0.12, 0.64, '#fff', -0.7, 1.3, 0, fr); }
  compact(fr);
  if (rider) {
    const r = person(rider); r.scale.setScalar(0.92); r.rotation.y = Math.PI / 2; r.position.set(-0.2, 0.22, 0);
    g.add(r); g.userData.rider = r;
  }
  return g;
}
function makeCat() {
  const g = new THREE.Group(), c = '#f59e0b', w = '#fff7ed', d = '#d97706';
  const b = new THREE.Group(); b.userData.pivot = true; g.add(b);
  box(0.26, 0.24, 0.56, c, 0, 0.32, 0, b);
  box(0.2, 0.06, 0.42, w, 0, 0.2, 0.02, b);
  box(0.27, 0.04, 0.08, d, 0, 0.45, -0.1, b); box(0.27, 0.04, 0.08, d, 0, 0.45, 0.08, b);
  box(0.3, 0.26, 0.26, c, 0, 0.5, 0.33, b);
  box(0.15, 0.09, 0.05, w, 0, 0.44, 0.47, b);
  box(0.07, 0.1, 0.05, c, -0.09, 0.67, 0.33, b); box(0.07, 0.1, 0.05, c, 0.09, 0.67, 0.33, b);
  box(0.05, 0.05, 0.02, '#1f1a17', -0.07, 0.53, 0.465, b); box(0.05, 0.05, 0.02, '#1f1a17', 0.07, 0.53, 0.465, b);
  box(0.04, 0.03, 0.02, '#f472b6', 0, 0.47, 0.5, b);
  compact(b);
  const tail = new THREE.Group(); tail.userData.pivot = true; tail.position.set(0, 0.42, -0.28); g.add(tail);
  box(0.06, 0.06, 0.42, c, 0, 0, -0.2, tail); compact(tail);
  tail.rotation.x = -0.7;
  const legs = [];
  for (const [x, z] of [[-0.08, 0.2], [0.08, 0.2], [-0.08, -0.2], [0.08, -0.2]]) {
    const l = new THREE.Group(); l.userData.pivot = true; l.position.set(x, 0.22, z); g.add(l);
    box(0.07, 0.22, 0.07, c, 0, -0.11, 0, l); compact(l); legs.push(l);
  }
  g.userData = {b, tail, legs};
  return g;
}
function makeChicken(c) {
  const g = new THREE.Group(), b = new THREE.Group(); b.userData.pivot = true; g.add(b);
  box(0.3, 0.28, 0.42, c, 0, 0.36, 0, b);
  box(0.24, 0.2, 0.12, c, 0, 0.5, -0.22, b);
  const h = new THREE.Group(); h.userData.pivot = true; h.position.set(0, 0.55, 0.18); b.add(h);
  box(0.16, 0.2, 0.16, c, 0, 0.08, 0.04, h);
  box(0.05, 0.1, 0.1, '#dc2626', 0, 0.22, 0.04, h);
  box(0.06, 0.05, 0.09, '#f59e0b', 0, 0.08, 0.15, h);
  box(0.04, 0.04, 0.02, '#111', -0.06, 0.12, 0.12, h); box(0.04, 0.04, 0.02, '#111', 0.06, 0.12, 0.12, h);
  compact(h);
  box(0.04, 0.24, 0.04, '#f59e0b', -0.07, 0.12, 0, b); box(0.04, 0.24, 0.04, '#f59e0b', 0.07, 0.12, 0, b);
  compact(b);
  g.userData = {b, h};
  return g;
}

/* ================= dunia statis ================= */
const ST = new THREE.Group(); scene.add(ST);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshLambertMaterial({color:'#8cc152'}));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

/* jalan tanah dan halaman */
box(170, 0.06, 6.6, '#dcc7a1', 40, 0.03, 4.15, ST).castShadow = false;
box(170, 0.07, 0.55, '#cbb48b', 40, 0.035, 3.4, ST).castShadow = false;
box(170, 0.07, 0.55, '#cbb48b', 40, 0.035, 5.5, ST).castShadow = false;
for (let i = 0; i < 70; i++) box(rnd(0.2, 0.5), 0.08, rnd(0.15, 0.3), '#b9a07a', rnd(-30, 110), 0.04, rnd(1.2, 7), ST).castShadow = false;
box(170, 0.05, 0.7, '#5f7f8c', 40, 0.02, 8.1, ST).castShadow = false; /* selokan */
box(170, 0.25, 0.18, '#a8a29e', 40, 0.12, 7.68, ST); box(170, 0.25, 0.18, '#a8a29e', 40, 0.12, 8.52, ST);
/* pagar bambu seberang jalan */
for (let x = -30; x < 112; x += 1.3) box(0.12, 1.1, 0.12, '#c8a165', x, 0.55, 9.4, ST);
box(142, 0.08, 0.08, '#b08a50', 41, 0.85, 9.4, ST); box(142, 0.08, 0.08, '#b08a50', 41, 0.45, 9.4, ST);

/* ---- kios TOKOKU ---- */
const roofG = new THREE.Group(); scene.add(roofG);
{
  const cream = '#f6e4bf', wood = '#a0703f', woodD = '#7a4f26';
  const fl = new THREE.Mesh(BOX, new THREE.MeshLambertMaterial({map:floorTex.t})); fl.scale.set(32.4, 0.14, 8); fl.position.set(15, 0.07, -3.05); fl.receiveShadow = true; ST.add(fl);
  box(32.4, 0.14, 0.3, '#c9a979', 15, 0.07, 1.0, ST);
  box(32.8, 4.7, 0.35, cream, 15, 2.35, -7.0, ST);
  box(32.4, 1.3, 0.06, '#e2c48e', 15, 0.65, -6.8, ST);
  box(0.35, 4.7, 7.9, cream, -1.0, 2.35, -3.05, ST); box(0.35, 4.7, 7.9, cream, 31.0, 2.35, -3.05, ST);
  box(0.06, 1.3, 7.6, '#e2c48e', -0.8, 0.65, -3.05, ST); box(0.06, 1.3, 7.6, '#e2c48e', 30.8, 0.65, -3.05, ST);
  for (const x of [-0.95, 30.95]) box(0.42, 4.7, 0.42, wood, x, 2.35, 0.75, ST);
  for (const x of [7.5, 15, 22.5]) box(0.42, 4.7, 0.42, wood, x, 2.35, 0.75, roofG);
  box(33, 0.42, 0.48, woodD, 15, 4.6, 0.75, roofG);
  const roof = box(34, 0.32, 9.8, '#9a3f22', 15, 5.25, -3.0, roofG); roof.rotation.x = 0.1;
  for (let i = 0; i < 17; i++) {
    const s = box(2.05, 0.12, 2.1, i % 2 ? '#e8573c' : '#fff3df', -1.4 + i * 2.05, 4.25, 1.85, roofG); s.rotation.x = 0.38;
    const sc = box(2.05, 0.32, 0.06, i % 2 ? '#e8573c' : '#fff3df', -1.4 + i * 2.05, 3.7, 2.82, roofG); sc.castShadow = false;
  }
  box(9.4, 2.0, 0.3, '#9a3f22', 15, 6.1, 0.95, roofG);
  signPlane(9, 1.8, texTokoku.t, 15, 6.1, 1.11, roofG);
  /* rak barang */
  box(0.16, 3.8, 1.35, wood, 3.05, 1.9, -6.0, ST); box(0.16, 3.8, 1.35, wood, 7.95, 1.9, -6.0, ST);
  box(5, 3.8, 0.08, '#8a5a2b', 5.5, 1.9, -6.65, ST);
  for (let i = 0; i < 6; i++) box(4.9, 0.1, 1.3, '#b07a45', 5.5, 0.3 + i * 0.7, -6.0, ST);
  /* meja packing */
  box(4.2, 0.16, 1.5, '#c28a52', 12.5, 1.05, -4.65, ST);
  for (const [x, z] of [[10.6, -5.25], [14.4, -5.25], [10.6, -4.05], [14.4, -4.05]]) box(0.16, 1.0, 0.16, '#8a5a2b', x, 0.5, z, ST);
  box(4.0, 0.08, 1.3, '#a9773f', 12.5, 0.35, -4.65, ST);
  box(0.85, 0.55, 0.65, '#d4a366', 12.2, 1.41, -4.8, ST); box(0.87, 0.08, 0.2, '#f1e3c4', 12.2, 1.69, -4.8, ST);
  const tr = cyl(0.18, 0.18, 0.12, 12, '#e7d3a8', 11.2, 1.19, -4.4, ST);
  const bw = cyl(0.28, 0.28, 0.95, 10, '#dbeafe', 13.6, 1.41, -4.9, ST); bw.rotation.z = Math.PI / 2;
  box(0.5, 0.02, 0.35, '#fff', 11.4, 1.14, -4.95, ST);
  /* etalase kaca + HP/iPad di atasnya */
  box(5, 1.0, 1.0, '#b07a45', 19.5, 0.5, -0.2, ST);
  box(4.9, 0.62, 0.92, mat('#cfeeff', {transparent:true, opacity:0.35}), 19.5, 1.32, -0.2, ST).castShadow = false;
  box(5.04, 0.06, 1.04, '#8a5a2b', 19.5, 1.65, -0.2, ST);
  for (let i = 0; i < 7; i++) box(0.35, 0.3, 0.3, ['#f97316', '#ec4899', '#3b82f6', '#22c55e', '#a855f7', '#facc15', '#ef4444'][i], 17.5 + i * 0.65, 1.18, -0.2, ST);
  const kal = cyl(0.3, 0.3, 0.75, 10, mat('#e0f2fe', {transparent:true, opacity:0.5}), 17.6, 2.06, -0.25, ST); kal.castShadow = false;
  cyl(0.32, 0.32, 0.1, 10, '#dc2626', 17.6, 2.47, -0.25, ST);
  for (let i = 0; i < 6; i++) ball(0.11, 0, '#fde68a', 17.5 + (i % 3) * 0.1, 1.85 + Math.floor(i / 3) * 0.2, -0.25 + (i % 2) * 0.1, ST);
  cyl(0.2, 0.2, 0.42, 8, mat('#fce7f3', {transparent:true, opacity:0.55}), 18.4, 1.89, -0.3, ST);
  box(0.5, 0.1, 0.4, '#374151', 21, 1.73, -0.25, ST);
  /* renceng sachet di depan */
  for (let i = 0; i < 9; i++) box(0.24, 1.3, 0.03, ['#dc2626', '#facc15', '#16a34a', '#7c3aed', '#0ea5e9', '#f97316'][i % 6], 16.6 + i * 0.36, 3.65, 0.5, roofG).castShadow = false;
  /* rak kirim */
  box(3.3, 0.5, 1.35, '#8fa070', 26, 0.25, -6.0, ST);
  signPlane(1.9, 0.48, texSiap.t, 26, 2.5, -6.8, ST);
  /* galon & dispenser, pot tanaman */
  box(0.55, 1.0, 0.55, '#f5f5f4', 0.2, 0.5, -6.2, ST);
  cyl(0.28, 0.28, 0.62, 10, mat('#60a5fa', {transparent:true, opacity:0.7}), 0.2, 1.33, -6.2, ST);
  for (const x of [0.1, 29.9]) { cyl(0.32, 0.24, 0.5, 8, '#b45309', x, 0.25, 0.25, ST); ball(0.5, 0, '#4caf50', x, 0.85, 0.25, ST); ball(0.35, 0, '#66bb6a', x + 0.2, 1.2, 0.15, ST); }
  /* dekorasi dinding */
  signPlane(1.0, 1.0, texClock.t, 15, 3.3, -6.8, ST);
  signPlane(1.1, 1.45, texPromo.t, 9.3, 2.7, -6.8, ST);
  signPlane(0.95, 1.2, texCal.t, 21.5, 2.7, -6.8, ST);
  box(1.6, 1.0, 0.05, '#86efac', 18.2, 2.7, -6.8, ST); box(1.4, 0.8, 0.06, '#fef9c3', 18.2, 2.7, -6.79, ST);
  /* lampu gantung */
  for (const x of [5, 12.5, 19.5, 26]) { box(0.04, 0.6, 0.04, '#333', x, 4.4, -3, ST); mesh(cg('bulb', () => new THREE.IcosahedronGeometry(0.2, 0)), bulbMat, x, 4.0, -3, ST); }
  /* lampu hias di tepi tenda */
  for (let i = 0; i < 26; i++) { const x = -1.2 + i * 1.29, y = 3.5 + Math.sin(i * 0.9) * 0.08; mesh(cg('fb', () => new THREE.IcosahedronGeometry(0.11, 0)), fairy[i % 4], x, y, 2.88, roofG).castShadow = false; }
  /* bale-bale bambu */
  box(3.4, 0.12, 0.95, '#c8a165', 1.9, 0.5, 1.45, ST);
  for (const x of [0.3, 3.5]) for (const z of [1.05, 1.85]) box(0.12, 0.5, 0.12, '#a07b45', x, 0.25, z, ST);
  for (let i = 0; i < 8; i++) box(0.05, 0.02, 0.95, '#a07b45', 0.35 + i * 0.44, 0.57, 1.45, ST);
  cyl(0.07, 0.06, 0.18, 8, '#7c4a1e', 2.3, 0.65, 1.35, ST);
}

/* ---- rumah kampung ---- */
function house(x, z, w, d, wall, roofC, ry) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; ST.add(g);
  box(w + 0.6, 0.3, d + 0.6, '#cbd5e1', 0, 0.15, 0, g);
  box(w, 3.2, d, wall, 0, 1.75, 0, g);
  box(w, 0.9, 0.06, '#e7d3a8', 0, 0.75, d / 2 + 0.01, g);
  const r = mesh(prism(w + 1.2, 2.1, d + 1.4), roofC, 0, 3.35, 0, g);
  r.rotation.y = Math.PI / 2; r.scale.set((d + 1.4) / (w + 1.2), 1, (w + 1.2) / (d + 1.4));
  box(1.0, 2.0, 0.08, '#7b4b2a', 0, 1.3, d / 2 + 0.04, g);
  for (const s of [-1, 1]) { box(1.0, 0.9, 0.08, '#cfe8f7', s * w * 0.3, 2.0, d / 2 + 0.04, g); box(1.15, 0.12, 0.1, '#8d6a4a', s * w * 0.3, 1.5, d / 2 + 0.06, g); }
  box(w + 0.4, 0.15, 1.6, '#8e5a3c', 0, 3.05, d / 2 + 0.8, g).rotation.x = 0.2;
  for (const s of [-1, 1]) box(0.15, 2.9, 0.15, '#8d6a4a', s * (w / 2 - 0.1), 1.45, d / 2 + 1.5, g);
  return g;
}
house(-9, -5.5, 8, 6, '#fff0d6', '#c0562b');
house(36.6, -6.2, 6.6, 5.6, '#e8f3dc', '#8e5a3c');
house(87, -5.5, 9, 6, '#fde4d0', '#b04a2a');
house(-20, -6, 7, 6, '#e0f2fe', '#9a3f22');
house(98, -6, 7, 6, '#fef3c7', '#c0562b');
house(8, -16, 8, 6, '#fce7f3', '#9a3f22'); house(22, -16, 7, 6, '#ecfccb', '#b04a2a');
house(48, -36, 7, 6, '#fff0d6', '#9a3f22'); house(60, -38, 6, 5, '#e0f2fe', '#c0562b');
house(76, -18, 7, 6, '#ede9fe', '#8e5a3c');

/* ---- sawah ---- */
const RICE = [];
{
  const x0 = 41.6, x1 = 62.4;
  for (let r = 0; r < 4; r++) {
    const z0 = -2.2 - r * 7, z1 = z0 - 6.4;
    box(x1 - x0, 0.1, 6.4, r % 2 ? '#79a84a' : '#86b65a', (x0 + x1) / 2, 0.05 + r * 0.06, (z0 + z1) / 2, ST).castShadow = false;
    box(x1 - x0, 0.03, 6.0, mat('#7cc0d8', {transparent:true, opacity:0.35}), (x0 + x1) / 2, 0.11 + r * 0.06, (z0 + z1) / 2, ST).castShadow = false;
    box(x1 - x0, 0.28, 0.6, '#a08458', (x0 + x1) / 2, 0.14 + r * 0.06, z1 - 0.3, ST);
    for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.85) for (let z = z0 - 0.4; z > z1 + 0.2; z -= 0.85) RICE.push([x + rnd(-0.12, 0.12), 0.1 + r * 0.06, z + rnd(-0.12, 0.12)]);
  }
  box(0.6, 0.3, 30, '#a08458', 52, 0.15, -16, ST);
  for (let x = x0; x <= x1; x += 1.2) box(0.1, 0.9, 0.1, '#c8a165', x, 0.45, -1.75, ST);
  box(x1 - x0, 0.07, 0.07, '#b08a50', (x0 + x1) / 2, 0.75, -1.75, ST);
  /* orang-orangan sawah pakai caping */
  box(0.12, 2.4, 0.12, '#8d6a4a', 49, 1.2, -9, ST); box(1.6, 0.1, 0.1, '#8d6a4a', 49, 1.9, -9, ST);
  box(0.7, 0.8, 0.3, '#ef4444', 49, 1.6, -9, ST); box(0.4, 0.4, 0.4, '#f5deb3', 49, 2.45, -9, ST); cone(0.6, 0.35, 8, '#d6b56d', 49, 2.8, -9, ST);
  /* gubuk */
  const gx = 58, gz = -15;
  for (const [a, b] of [[-1.2, -1], [1.2, -1], [-1.2, 1], [1.2, 1]]) box(0.15, 2.6, 0.15, '#8d6a4a', gx + a, 1.3, gz + b, ST);
  box(2.7, 0.12, 2.3, '#c8a165', gx, 0.9, gz, ST);
  const gr = cone(2.3, 1.4, 4, '#caa45a', gx, 3.2, gz, ST); gr.rotation.y = Math.PI / 4;
}
const riceMat = new THREE.MeshLambertMaterial({color:'#ffffff', flatShading:true});
const riceTime = {value:0};
riceMat.onBeforeCompile = sh => {
  sh.uniforms.uTime = riceTime;
  sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec4 wp0 = instanceMatrix * vec4(0.,0.,0.,1.);\nfloat sw = sin(uTime*1.7 + wp0.x*0.6 + wp0.z*0.4) * 0.16 * max(position.y + 0.35, 0.);\ntransformed.x += sw; transformed.z += sw*0.4;\n#endif');
};
const rice = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.75, 4), riceMat, RICE.length);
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
/* rumput liar */
{
  const n = isMobile ? 260 : 520, gr = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 0.45, 3), riceMat, n);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let x, z;
    do { x = rnd(-30, 110); z = rnd(-12, 22); } while ((z > 0.6 && z < 9.6) || (x > -1.5 && x < 31.5 && z > -7.5 && z < 1.2) || (x > 41 && x < 63 && z < -1.5));
    m4.makeRotationY(Math.random() * 3); m4.setPosition(x, 0.2, z);
    gr.setMatrixAt(i, m4); gr.setColorAt(i, c.set(Math.random() < 0.5 ? '#6ea83d' : '#7fbf4a'));
  }
  scene.add(gr);
}

/* ---- agen paket ---- */
{
  const x = 74, z = -4.4, wall = '#fff4e0';
  box(12.6, 0.25, 8.2, '#cbd5e1', x, 0.12, z, ST);
  box(12.2, 4.2, 0.3, wall, x, 2.1, -8.1, ST);
  box(0.3, 4.2, 7.6, wall, 68, 2.1, z, ST); box(0.3, 4.2, 7.6, wall, 80, 2.1, z, ST);
  box(3.6, 4.2, 0.3, wall, 69.8, 2.1, -0.7, ST); box(3.6, 4.2, 0.3, wall, 78.2, 2.1, -0.7, ST);
  box(4.8, 1.3, 0.3, wall, x, 3.55, -0.7, ST);
  box(4.8, 1.1, 0.9, '#a1887f', x, 0.55, -0.55, ST); box(5, 0.1, 1.0, '#6d4c41', x, 1.12, -0.55, ST);
  box(11.6, 0.1, 7, '#9ca3af', x, 0.27, z, ST);
  for (let i = 0; i < 9; i++) box(rnd(0.6, 1), rnd(0.4, 0.7), rnd(0.6, 0.9), i % 3 ? '#d4a366' : '#c08a4e', 71 + (i % 3) * 1.1, 0.55 + Math.floor(i / 3) * 0.6, -7.3, ST);
  box(12.8, 0.35, 8.6, '#1e3a8a', x, 4.35, z, ST);
  for (let i = 0; i < 8; i++) { const s = box(0.62, 0.1, 1.5, i % 2 ? '#ef4444' : '#fff', 71.8 + i * 0.62, 2.85, 0.0, ST); s.rotation.x = 0.35; }
  box(6.2, 1.1, 0.25, '#1e3a8a', x, 5.05, -0.55, ST);
  signPlane(6, 1.0, texAgen.t, x, 5.05, -0.41, ST);
  box(0.12, 1.6, 0.12, '#7a5230', 45, 0.8, -1.2, ST);
  signPlane(2.0, 0.75, texArah.t, 45, 1.75, -1.12, ST);
}
/* ---- gunung, bukit, pohon ---- */
for (const [x, z, r, h, c] of [[-70, -170, 70, 60, '#7fa79a'], [10, -190, 90, 80, '#8db5a8'], [95, -175, 75, 64, '#7fa79a'], [170, -190, 80, 70, '#92b8ad'], [-140, -180, 70, 55, '#9cbfb4']]) {
  const m = cone(r, h, 7, c, x, h / 2 - 2, z, ST); m.castShadow = false;
  const cap = cone(r * 0.22, h * 0.22, 7, '#c7dcd4', x, h - 2 - h * 0.11 + 0.5, z, ST); cap.castShadow = false;
}
for (const [x, z, s] of [[-30, -60, 30], [30, -70, 36], [90, -62, 30], [140, -70, 34], [-80, -50, 26]]) { const m = ball(s, 1, '#7fb05a', x, -s * 0.55, z, ST); m.scale.y = 0.6; m.castShadow = false; }

const PALMS = [];
function palm(x, z, h, lean) {
  const tr = new THREE.Group(); tr.position.set(x, 0, z); ST.add(tr);
  const segs = 5;
  for (let i = 0; i < segs; i++) {
    const y = i * h / segs, off = Math.pow(i / segs, 1.6) * lean;
    const s = cyl(0.2 - i * 0.02, 0.24 - i * 0.02, h / segs + 0.05, 6, i % 2 ? '#8a6a3d' : '#9c7a48', off, y + h / segs / 2, 0, tr);
    s.rotation.z = -lean * 0.08;
  }
  const crown = new THREE.Group(); crown.position.set(x + lean, h, z); scene.add(crown);
  for (let i = 0; i < 8; i++) {
    const lf = new THREE.Group(); lf.rotation.y = i / 8 * TAU; crown.add(lf);
    const b = box(0.5, 0.06, 2.6, i % 2 ? '#3f9a3f' : '#4caf50', 0, 0, 1.25, lf); b.rotation.x = 0.45;
  }
  for (let i = 0; i < 3; i++) ball(0.2, 0, '#8d6e45', Math.cos(i * 2.1) * 0.25, -0.2, Math.sin(i * 2.1) * 0.25, crown);
  compact(crown);
  PALMS.push({crown, seed:Math.random() * 9});
}
function tree(x, z, s) {
  const g = new THREE.Group(); g.position.set(x, 0, z); ST.add(g);
  cyl(0.3 * s, 0.42 * s, 2.6 * s, 6, '#7a5230', 0, 1.3 * s, 0, g);
  ball(1.7 * s, 0, '#4caf50', 0, 3.4 * s, 0, g); ball(1.2 * s, 0, '#66bb6a', 1.1 * s, 3.0 * s, 0.4 * s, g); ball(1.2 * s, 0, '#43a047', -1.0 * s, 3.1 * s, -0.3 * s, g); ball(1.0 * s, 0, '#5cb85c', 0.2 * s, 4.3 * s, 0.2 * s, g);
}
function banana(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); ST.add(g);
  cyl(0.18, 0.24, 2.2, 6, '#7fa650', 0, 1.1, 0, g);
  for (let i = 0; i < 6; i++) { const l = new THREE.Group(); l.position.y = 2.1; l.rotation.y = i / 6 * TAU; g.add(l); const b = box(0.7, 0.05, 1.9, '#5fb04a', 0, 0.25, 0.85, l); b.rotation.x = -0.5; }
}
function bush(x, z, s) { ball(0.8 * s, 0, '#5a9e3a', x, 0.5 * s, z, ST); ball(0.6 * s, 0, '#6fb043', x + 0.6 * s, 0.4 * s, z + 0.2, ST); }
for (const [x, z, h, l] of [[-3.5, -1, 7, 0.8], [-5, 5.5, 8, -0.6], [32.2, -9, 7.5, 0.5], [40.8, -9.5, 8, -0.7], [63.5, -7.5, 7, 0.6], [81, -9.6, 8.5, -0.5], [88, 2.5, 7.5, 0.7], [5, 24, 8, 0.6], [28, 26, 7, -0.6], [52, 23, 8, 0.5], [70, 25, 7.5, -0.5], [92, 24, 8, 0.6], [-14, 22, 7, 0.5]]) palm(x, z, h, l);
tree(64.8, -3.2, 1.05); tree(-7, -12, 1.2); tree(31, -12.5, 1.1); tree(88, -13, 1.2); tree(14, 24, 1.1); tree(62, 25, 1); tree(-24, 4, 1.2); tree(104, 3, 1.1);
for (const [x, z] of [[36, 22], [-2, 23], [78, 21], [45, 24], [18, 22], [98, 22], [-3.2, 2.5]]) banana(x, z);
for (const [x, z, s] of [[10, 10.4, 1], [24, 10.6, 0.9], [40, 10.4, 1.1], [60, 10.5, 1], [84, 10.4, 0.9], [-8, 10.5, 1], [66.3, -1.2, 0.8], [81, -1.2, 0.9], [32, -0.6, 0.7]]) bush(x, z, s);
/* tiang listrik di belakang bangunan */
{
  const tops = [];
  for (let x = -24; x <= 112; x += 17) { box(0.22, 8, 0.22, '#6b7280', x, 4, -9.4, ST); box(1.8, 0.14, 0.14, '#6b7280', x, 7.6, -9.4, ST); tops.push(x); }
  const pts = [];
  for (const dz of [-0.75, 0.75]) for (let i = 0; i < tops.length - 1; i++) {
    for (let k = 0; k < 8; k++) {
      const a = k / 8, b = (k + 1) / 8, sag = t => 7.6 - Math.sin(t * Math.PI) * 0.7;
      pts.push(lerp(tops[i], tops[i + 1], a) + dz, sag(a), -9.4, lerp(tops[i], tops[i + 1], b) + dz, sag(b), -9.4);
    }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({color:'#374151'})));
}
compact(ST); compact(roofG);

/* ================= benda dinamis ================= */
/* stok di rak: tiap baris produk 6 slot */
function productMesh(id) {
  const g = new THREE.Group();
  if (id === 'kaos') { box(0.6, 0.14, 0.5, '#fb923c', 0, 0.07, 0, g); box(0.6, 0.14, 0.5, '#fde68a', 0, 0.21, 0, g); }
  else if (id === 'case') { box(0.3, 0.5, 0.07, '#ec4899', -0.1, 0.25, 0, g); box(0.3, 0.5, 0.07, '#1f2937', 0.12, 0.25, 0.08, g); }
  else if (id === 'gelas') { cyl(0.17, 0.15, 0.36, 8, '#f5f5f4', 0, 0.18, 0, g); box(0.06, 0.18, 0.12, '#f5f5f4', 0.2, 0.2, 0, g); }
  else if (id === 'tas') { box(0.55, 0.42, 0.22, '#92400e', 0, 0.21, 0, g); box(0.4, 0.05, 0.05, '#78350f', 0, 0.47, 0, g); }
  else { cyl(0.1, 0.11, 0.36, 8, '#a78bfa', 0, 0.18, 0, g); cyl(0.06, 0.06, 0.12, 8, '#f5f5f4', 0, 0.42, 0, g); }
  return compact(g);
}
const PIDS = ['kaos', 'case', 'gelas', 'tas', 'serum'];
const stockSlots = PIDS.map((id, r) => {
  const arr = [];
  for (let k = 0; k < 6; k++) { const m = productMesh(id); m.position.set(3.6 + k * 0.78, 0.35 + r * 0.7, -5.95); m.visible = false; scene.add(m); arr.push(m); }
  return arr;
});
function parcel(w, h, d) {
  const g = new THREE.Group();
  box(w, h, d, '#d4a366', 0, 0, 0, g); box(w + 0.02, h + 0.02, 0.14, '#f1e3c4', 0, 0, 0, g); box(0.2, 0.02, d * 0.4, '#fff', w * 0.2, h / 2 + 0.01, d * 0.2, g);
  return compact(g);
}
const outboxSlots = [];
for (let i = 0; i < 6; i++) { const p = parcel(0.95, 0.55, 0.85); p.position.set(25 + (i % 3) * 1.0, 0.78 + Math.floor(i / 3) * 0.57, -6.0); p.rotation.y = rnd(-0.12, 0.12); p.visible = false; scene.add(p); outboxSlots.push(p); }
/* layar HP di etalase berkedip saat ada chat */
const padScreenMat = new THREE.MeshLambertMaterial({color:'#93c5fd', emissive:'#3b82f6', emissiveIntensity:0.2});
{
  const st = box(0.06, 0.4, 0.06, '#374151', 21, 1.9, -0.3); scene.add(st);
  const tab = new THREE.Group(); tab.position.set(21, 2.2, -0.25); tab.rotation.x = -0.35; scene.add(tab);
  box(0.75, 0.55, 0.05, '#111827', 0, 0, 0, tab);
  mesh(BOX, padScreenMat, 0, 0, 0.03, tab).scale.set(0.65, 0.45, 0.01);
}
/* upgrade yang kelihatan di kios */
const UPV = {};
function upGroup(k, build) { const g = new THREE.Group(); build(g); compact(g); g.visible = false; scene.add(g); UPV[k] = g; return g; }
upGroup('printer', g => { box(0.62, 0.3, 0.5, '#374151', 14.05, 1.28, -4.95, g); box(0.4, 0.02, 0.3, '#fff', 14.05, 1.32, -4.6, g); box(0.08, 0.04, 0.02, '#22c55e', 14.25, 1.38, -4.7, g); });
upGroup('lakban', g => { for (let i = 0; i < 3; i++) cyl(0.2, 0.2, 0.13, 10, '#c8a165', 10.95, 1.2 + i * 0.14, -5.05, g); });
upGroup('meja', g => { box(1.2, 1.4, 0.7, '#60a5fa', 9.4, 0.7, -6.2, g); for (let i = 0; i < 3; i++) box(1.1, 0.04, 0.02, '#1e3a8a', 9.4, 0.3 + i * 0.45, -5.84, g); });
upGroup('ring', g => { cyl(0.04, 0.04, 1.9, 6, '#111827', 23.4, 0.95, -5.6, g); for (let i = 0; i < 3; i++) { const l = box(0.04, 0.04, 0.7, '#111827', 23.4, 0.15, -5.6, g); l.rotation.y = i * 2.1; } const t = mesh(cg('tor', () => new THREE.TorusGeometry(0.42, 0.06, 6, 18)), new THREE.MeshLambertMaterial({color:'#fff', emissive:'#fff7d6', emissiveIntensity:0.9}), 23.4, 2.15, -5.6, g); t.userData.keep = true; });
upGroup('wifi', g => { box(0.6, 0.12, 0.4, '#f5f5f4', 5.5, 4.27, -6.0, g); box(0.04, 0.4, 0.04, '#111', 5.3, 4.5, -6.15, g); box(0.04, 0.4, 0.04, '#111', 5.7, 4.5, -6.15, g); box(0.06, 0.04, 0.02, '#22c55e', 5.5, 4.27, -5.79, g); });
upGroup('kopi', g => { box(1.2, 1.0, 0.8, '#a16207', 28.8, 0.5, -6.1, g); box(0.55, 0.75, 0.5, '#1f2937', 28.6, 1.38, -6.1, g); box(0.3, 0.1, 0.25, '#dc2626', 28.6, 1.55, -5.84, g); cyl(0.09, 0.08, 0.16, 8, '#fff', 29.15, 1.08, -5.9, g); });
upGroup('cctv', g => { box(0.4, 0.22, 0.22, '#e5e7eb', 12.5, 4.1, -6.7, g); box(0.06, 0.06, 0.02, '#ef4444', 12.5, 4.1, -6.58, g); });
const fanG = new THREE.Group(); scene.add(fanG); fanG.visible = false; UPV.kipas = fanG;
{
  const base = new THREE.Group(); cyl(0.35, 0.4, 0.08, 10, '#1f2937', 0, 0.04, 0, base); cyl(0.05, 0.05, 1.4, 6, '#9ca3af', 0, 0.72, 0, base); box(0.3, 0.3, 0.35, '#1f2937', 0, 1.45, -0.1, base); compact(base); fanG.add(base);
  const bl = new THREE.Group(); bl.position.set(0, 1.45, 0.15); fanG.add(bl);
  for (let i = 0; i < 3; i++) { const b = box(0.16, 0.5, 0.03, '#60a5fa', 0, 0.22, 0, new THREE.Group()); const pv = b.parent; pv.rotation.z = i / 3 * TAU; bl.add(pv); }
  fanG.position.set(29.3, 0, -3.8); fanG.rotation.y = -0.9; fanG.userData.bl = bl;
}
/* zona kurir */
const kurirZone = new THREE.Group(); scene.add(kurirZone); kurirZone.visible = false;
{
  for (let x = 33; x < 41.5; x += 0.9) box(0.5, 0.03, 0.12, '#eab308', x, 0.07, 1.4, kurirZone).castShadow = false;
  for (let x = 33; x < 41.5; x += 0.9) box(0.5, 0.03, 0.12, '#eab308', x, 0.07, 3.8, kurirZone).castShadow = false;
  box(0.12, 1.9, 0.12, '#7a5230', 33.2, 0.95, 1.0, kurirZone);
  compact(kurirZone);
  signPlane(1.4, 0.55, texKurir.t, 33.2, 1.95, 1.08, kurirZone);
}
/* rolling door agen saat tutup */
const shutter = new THREE.Group(); scene.add(shutter);
signPlane(4.8, 2.3, texTutup.t, 0, 0, 0, shutter); shutter.position.set(74, 2.2, -0.52);

/* ---- karakter ---- */
const player = person({shirt:'#f97316', apron:'#fff3e0', bag:'#2563eb', hair:'#2b1d12', pants:'#334155', shoe:'#3a2a1e'});
scene.add(player);
const handParcels = [];
for (let i = 0; i < 3; i++) { const p = parcel(0.62, 0.36, 0.5); p.position.set(0, 1.25 + i * 0.38, 0.62); p.visible = false; player.add(p); handParcels.push(p); }
const bapak = person({shirt:'#f5f5f4', sarong:'#4b5d8a', peci:true, skin:'#d9a066', mustache:true, bald:true, hold:'#fef3c7', pants:'#4b5d8a'});
scene.add(bapak); bapak.position.set(1.35, -0.25, 1.4);
const staff = person({shirt:'#2563eb', cap:'#1d4ed8', pants:'#1f2937'});
scene.add(staff); staff.position.set(74, 0.25, -1.6);
const LOOKS = [
  {shirt:'#e91e63', hijab:'#fde68a', pants:'#4c1d95'},
  {shirt:'#009688', hair:'#111', pants:'#1f2937', cap:'#dc2626'},
  {shirt:'#795548', hair:'#3b2416', pants:'#334155', long:true},
  {shirt:'#3f51b5', peci:true, pants:'#78350f', sarong:'#14532d'},
  {shirt:'#ff9800', hijab:'#0ea5e9', pants:'#1e3a8a'},
  {shirt:'#607d8b', hair:'#111', pants:'#111827'}
];
const queueP = LOOKS.map(l => { const p = person(l); p.visible = false; scene.add(p); return {m:p, x:60, z:4, ph:0, on:false}; });
const walkers = LOOKS.slice(0, 4).map((l, i) => { const p = person(Object.assign({}, l, i === 3 ? {caping:true, peci:false} : {})); scene.add(p); return {m:p, x:38 + i * 6, z:i % 2 ? 6.4 : 3.0, dir:i % 2 ? 1 : -1, sp:rnd(1.3, 2), ph:0}; });
const walkIn = LOOKS.slice(0, 4).map(l => { const p = person(l); p.visible = false; scene.add(p); return p; });
let wiState = {ref:null, x:0, z:0, m:null, ph:0};
const kid = person({shirt:'#ef4444', hair:'#111', pants:'#1e40af', scale:0.68}); scene.add(kid); kid.position.set(46.6, 0.3, -4.6); kid.rotation.y = Math.PI * 0.85;
const kite = new THREE.Group(); scene.add(kite);
{
  const d = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshLambertMaterial({color:'#ef4444', side:THREE.DoubleSide}));
  d.rotation.z = Math.PI / 4; kite.add(d);
  const d2 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshLambertMaterial({color:'#facc15', side:THREE.DoubleSide}));
  d2.rotation.z = Math.PI / 4; d2.position.z = 0.01; kite.add(d2);
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(BOX, mat(i % 2 ? '#f97316' : '#fff')); t.scale.set(0.15, 0.3, 0.02); t.position.set(Math.sin(i) * 0.1, -1.1 - i * 0.4, 0); kite.add(t); }
}
const kiteLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:12}, () => new THREE.Vector3())), new THREE.LineBasicMaterial({color:'#f5f5f4'}));
scene.add(kiteLine);
const cat = makeCat(); scene.add(cat);
const catS = {x:6, z:2.6, tx:6, tz:2.6, wait:2, ph:0, jump:0};
const chickens = ['#f5f5f4', '#b45309', '#f5f5f4'].map((c, i) => { const m = makeChicken(c); scene.add(m); return {m, x:44 + i * 5, z:0.2 + i * 0.4, tx:44, tz:0.5, wait:rnd(0, 3), peck:0}; });
const passBikes = [{m:bike('#e11d48', {shirt:'#fde68a', helmet:'#e11d48', pants:'#1f2937'}), x:-20, dir:1, z:5.0, sp:12, horn:false},
                   {m:bike('#0ea5e9', {shirt:'#f5f5f4', helmet:'#111827', pants:'#334155'}), x:120, dir:-1, z:3.3, sp:10, horn:false}];
passBikes.forEach(b => scene.add(b.m));
const parked = bike('#16a34a', null); parked.position.set(66.4, 0, -1.4); parked.rotation.y = 0.4; scene.add(parked);
const COLS = ['#16a34a', '#2563eb', '#dc2626', '#9333ea'];
const cBikes = COLS.map((c, i) => { const b = bike(c, {shirt:c, helmet:c, pants:'#1f2937', vest:'#facc15'}, c); b.visible = false; scene.add(b); return {m:b, id:null, x:110, tx:110, slot:0}; });

/* sorotan stasiun & panah petunjuk */
const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.2, 28), new THREE.MeshBasicMaterial({color:'#f97316', transparent:true, opacity:0.8, depthWrite:false}));
ring.rotation.x = -Math.PI / 2; ring.position.y = 0.16; scene.add(ring);
const tapMark = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.4, 20), new THREE.MeshBasicMaterial({color:'#fff', transparent:true, opacity:0, depthWrite:false}));
tapMark.rotation.x = -Math.PI / 2; tapMark.position.y = 0.17; scene.add(tapMark);
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.8, 4), new THREE.MeshLambertMaterial({color:'#f97316', emissive:'#c2410c', emissiveIntensity:0.5}));
arrow.rotation.x = Math.PI; scene.add(arrow);

/* awan */
const clouds = [];
for (let i = 0; i < 10; i++) {
  const g = new THREE.Group();
  for (let k = 0; k < 4; k++) ball(rnd(2.5, 4.5), 0, '#ffffff', k * 3.2 - 5, rnd(-0.6, 0.8), rnd(-1, 1), g);
  compact(g); g.traverse(o => { if (o.isMesh) o.castShadow = false; });
  g.position.set(rnd(-80, 160), rnd(26, 40), rnd(-120, -40)); g.scale.y = 0.6;
  scene.add(g); clouds.push({g, sp:rnd(0.6, 1.4)});
}
/* hujan */
const RAIN_N = isMobile ? 500 : 900;
const rainPos = new Float32Array(RAIN_N * 6);
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({color:'#dbeafe', transparent:true, opacity:0.55}));
rain.frustumCulled = false; rain.visible = false; scene.add(rain);
const rainD = Array.from({length:RAIN_N}, () => [rnd(-28, 28), rnd(0, 24), rnd(-22, 18)]);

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
R.menu = (f, v) => { mode = 'menu'; menuF = f; view = v || 'hub'; };
R.play = () => { mode = 'play'; camT.set(S.pl.x, 1, S.pl.z - 1); };
R.fx = (text, col, pos, delay) => { FX.push({id:fxId++, text, col, x:pos.x, y:pos.y, z:pos.z, t:-(delay || 0)}); };
R.catPos = () => ({x:catS.x, z:catS.z});
R.catPet = () => { catS.jump = 1; catS.wait = 4; catS.tx = catS.x; catS.tz = catS.z; };
R.say = (who, text) => { SAY[who] = {text, t:5.5}; };

/* tap / klik tanah untuk jalan */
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
const SKY = [[0, '#ffb98a', '#ffe2c2'], [0.1, '#7cc4ff', '#d3efff'], [0.6, '#6fb8ff', '#cdeeff'], [0.73, '#ff9e6b', '#ffd3a1'], [0.84, '#6a55a8', '#e39a8c'], [0.93, '#1d2556', '#3c4377'], [1.01, '#121838', '#272c55']];
const cA = new THREE.Color(), cB = new THREE.Color(), cT = new THREE.Color(), cH = new THREE.Color();
function skyAt(f) {
  let i = 0; while (i < SKY.length - 2 && f > SKY[i + 1][0]) i++;
  const a = SKY[i], b = SKY[i + 1], k = sstep(0, 1, (f - a[0]) / (b[0] - a[0]));
  cT.set(a[1]).lerp(cB.set(b[1]), k); cH.set(a[2]).lerp(cA.set(b[2]), k);
}
const grey = new THREE.Color('#8a94a6');
function updateEnv(f, playing, tgt) {
  skyAt(f);
  const raining = playing && S && S.ev === 'hujan';
  if (raining) { cT.lerp(grey, 0.55); cH.lerp(grey, 0.5); }
  skyU.top.value.copy(cT); skyU.bot.value.copy(cH);
  scene.fog.color.copy(cH);
  scene.fog.near = raining ? 35 : 70; scene.fog.far = raining ? 150 : 230;
  const night = sstep(0.78, 0.95, f), dawn = 1 - sstep(0, 0.1, f), dusk = sstep(0.62, 0.8, f);
  const ang = lerp(Math.PI * 0.92, Math.PI * 0.08, Math.min(1, f / 0.86));
  const el = Math.sin(Math.min(1, f / 0.86) * Math.PI);
  const dir = new THREE.Vector3(Math.cos(ang) * 0.8, 0.25 + el * 0.9, 0.55).normalize();
  if (night > 0.5) dir.set(-0.35, 0.8, 0.5).normalize();
  sun.position.copy(tgt).addScaledVector(dir, 60); sun.target.position.copy(tgt);
  sun.intensity = lerp(lerp(2.7, 1.7, Math.max(dawn, dusk)), 0.45, night) * (raining ? 0.35 : 1);
  sun.color.set(night > 0.5 ? '#9fb4ff' : Math.max(dawn, dusk) > 0.3 ? '#ffc58a' : '#fff4de');
  hemi.intensity = lerp(1.25, 0.55, night) * (raining ? 0.8 : 1);
  hemi.color.copy(cH).lerp(cA.set('#ffffff'), 0.4);
  hemi.groundColor.set(night > 0.5 ? '#2b3550' : '#6b8f3a');
  sunDisc.position.copy(camera.position).addScaledVector(new THREE.Vector3(Math.cos(ang) * 0.8, 0.1 + el * 0.7, -0.6).normalize(), 420); sunDisc.lookAt(camera.position);
  sunDisc.visible = night < 0.4 && !raining;
  sunDisc.material.color.set(Math.max(dawn, dusk) > 0.3 ? '#ffb36b' : '#fff3b0');
  moonDisc.position.copy(camera.position).add(new THREE.Vector3(-120, 220, -340)); moonDisc.lookAt(camera.position); moonDisc.visible = night > 0.3 && !raining;
  stars.position.copy(camera.position); sky.position.copy(camera.position);
  stars.material.opacity = raining ? 0 : night;
  const power = !(playing && S && S.ev === 'listrik');
  const lit = Math.max(night, sstep(0.66, 0.82, f) * 0.6) * (power ? 1 : 0);
  bulbMat.emissiveIntensity = lit * 1.6;
  fairy.forEach((m, i) => m.emissiveIntensity = lit * (0.6 + 0.6 * Math.max(0, Math.sin(T * 3 + i * 1.6))));
  lampK.intensity = lit * 14; lampA.intensity = lit * 7;
  rain.visible = raining;
  SFX.rain(raining && mode === 'play');
  return night;
}

/* ================= update tiap frame ================= */
let T = 0, last = performance.now(), stockT = 0, ambT = 3, lastMin = -1;
const camT = new THREE.Vector3(15, 1.5, -2), camP = new THREE.Vector3(20, 9, 22), camLook = new THREE.Vector3(15, 1.5, -2);
function stationsSafe() { try { return S && S.phase === 'jual' ? stations() : {}; } catch (e) { return {}; } }

function updateWorld(dt, playing, night) {
  riceTime.value = T;
  PALMS.forEach(p => { p.crown.rotation.z = Math.sin(T * 0.9 + p.seed) * 0.06; p.crown.rotation.x = Math.sin(T * 0.7 + p.seed) * 0.04; });
  clouds.forEach(c => { c.g.position.x += c.sp * dt; if (c.g.position.x > 180) c.g.position.x = -100; });
  const hasS = !!S;
  /* pemain */
  if (playing) {
    player.position.set(S.pl.x, 0.14 * (S.pl.z < 0.9 && S.pl.x > -1 && S.pl.x < 31 ? 1 : 0), S.pl.z);
    turnTo(player, S.pl.a, dt * 12);
    anim(player, S.pl.ph, S.pl.mv, T, 0, S.hand.length ? 'carry' : null);
    handParcels.forEach((p, i) => p.visible = i < S.hand.length);
    roofG.visible = !(S.pl.z < 3.4 && S.pl.x > -2.5 && S.pl.x < 32.5);
  } else {
    roofG.visible = true;
    const nightView = view === 'night';
    if (nightView) { player.position.set(3.0, -0.25, 1.4); player.rotation.y = 0; anim(player, 0, false, T, 1, 'sit'); }
    else { player.position.set(15, 0.14, -2.2); player.rotation.y = view === 'start' ? 0.4 : 0; anim(player, 0, false, T, 0, null); }
    handParcels.forEach(p => p.visible = false);
  }
  /* stok rak, rak kirim, upgrade (tidak perlu tiap frame) */
  stockT -= dt;
  if (stockT <= 0) {
    stockT = 0.2;
    PIDS.forEach((id, r) => {
      const open = hasS ? S.day >= [1, 1, 2, 3, 4][r] : r < 2;
      const n = hasS ? (open ? Math.min(6, S.stock[id]) : 0) : 4;
      stockSlots[r].forEach((m, k) => m.visible = k < n);
    });
    const ob = hasS && S.phase === 'jual' ? S.outbox.length : 0;
    outboxSlots.forEach((m, i) => m.visible = i < ob);
    for (const k in UPV) UPV[k].visible = hasS && !!S.up[k];
    kurirZone.visible = hasS && !!S.up.pickup;
    const m = hasS && S.phase === 'jual' ? clockMin() : Math.round(480 + menuF * 540);
    if (m !== clockShown) { clockShown = m; drawClock(m); }
    if (hasS && S.day !== dayShown) { dayShown = S.day; drawCal(S.day); }
  }
  if (UPV.kipas.visible) UPV.kipas.userData.bl.rotation.z += dt * 18;
  padScreenMat.emissiveIntensity = playing && S.chats.length ? (Math.sin(T * 10) > 0 ? 1.3 : 0.5) : 0.25 + night * 0.4;
  /* Pak Darto selonjoran di bale-bale, sesekali nyeruput kopi */
  anim(bapak, 0, false, T, 2, 'sit');
  const sip = (T % 9) < 1.4;
  bapak.userData.armR.rotation.x = lerp(bapak.userData.armR.rotation.x, sip ? -2.0 : -0.5, dt * 6);
  bapak.userData.head.rotation.y = Math.sin(T * 0.4) * 0.3;
  /* petugas agen */
  anim(staff, 0, false, T, 5, null);
  staff.userData.armR.rotation.x = Math.sin(T * 3) * 0.4 - 0.6;
  staff.rotation.y = 0;
  const agenClosed = playing ? S.t >= DAY * AGEN_CLOSE : (view === 'night');
  shutter.visible = agenClosed; staff.visible = !agenClosed;
  /* antrean agen */
  const qn = playing ? S.queue : agenClosed ? 0 : 2;
  queueP.forEach((q, i) => {
    const on = i < qn;
    const tx = 74 - i * 1.25, tz = i === 0 ? 0.5 : 0.7;
    if (on && !q.on) { q.on = true; q.x = tx - 6; q.z = 4.5; q.m.visible = true; }
    if (!on && q.on) { q.on = false; q.leaving = true; }
    if (q.leaving) {
      q.z += dt * 2.5; q.x += dt * 2;
      q.ph += dt * 8; anim(q.m, q.ph, true, T, i, null); q.m.rotation.y = 0.6;
      if (q.z > 7.5) { q.leaving = false; q.m.visible = false; }
    } else if (q.on) {
      const dx = tx - q.x, dz = tz - q.z, d = Math.hypot(dx, dz);
      const mv = d > 0.05;
      if (mv) { const s = Math.min(d, dt * 2.6); q.x += dx / d * s; q.z += dz / d * s; q.ph += s * 1.7; turnTo(q.m, Math.atan2(dx, dz), dt * 8); }
      else turnTo(q.m, i === 0 ? Math.PI : Math.PI / 2, dt * 5);
      anim(q.m, q.ph, mv, T, i * 1.7, null);
    }
    q.m.position.set(q.x, 0, q.z);
  });
  /* warga jalan-jalan */
  walkers.forEach((w, i) => {
    w.x += w.dir * w.sp * dt; w.ph += w.sp * dt * 1.7;
    if (w.x < 34) w.dir = 1; if (w.x > 61) w.dir = -1;
    w.m.position.set(w.x, 0, w.z); turnTo(w.m, w.dir > 0 ? Math.PI / 2 : -Math.PI / 2, dt * 6);
    anim(w.m, w.ph, true, T, i, null);
  });
  /* motor lewat */
  passBikes.forEach(b => {
    b.x += b.dir * b.sp * dt;
    if (b.x > 125) { b.x = -30; b.horn = false; } if (b.x < -30) { b.x = 125; b.horn = false; }
    b.m.position.set(b.x, Math.abs(Math.sin(T * 9)) * 0.03, b.z); b.m.rotation.y = b.dir > 0 ? 0 : Math.PI;
    anim(b.m.userData.rider, 0, false, T, 0, 'ride');
    if (playing && !b.horn && Math.abs(b.x - S.pl.x) < 9) { b.horn = true; SFX.moto(); }
  });
  /* kurir antre di zona kurir */
  const cur = playing && S.up.pickup ? S.couriers : [];
  cBikes.forEach(b => { if (b.id !== null && !cur.find(c => c.id === b.id)) { b.id = null; b.tx = 130; } });
  cur.forEach((c, i) => {
    let b = cBikes.find(x => x.id === c.id);
    if (!b) { b = cBikes.find(x => x.id === null && !x.m.visible) || cBikes.find(x => x.id === null); b.id = c.id; b.x = 105; b.m.visible = true; }
    b.tx = 35.8 + i * 2.4; b.c = c;
  });
  cBikes.forEach((b, i) => {
    if (!b.m.visible) return;
    const dx = b.tx - b.x, s = Math.sign(dx) * Math.min(Math.abs(dx), dt * 14);
    b.x += s;
    b.m.position.set(b.x, 0, 2.6 + (b.id === null ? 1.6 : 0));
    b.m.rotation.y = dx > 0.1 ? 0 : Math.PI;
    anim(b.m.userData.rider, 0, false, T, i, 'ride');
    if (b.id === null && b.x > 120) b.m.visible = false;
  });
  /* pembeli langsung */
  const w = playing ? S.walk : null;
  if (w !== wiState.ref) {
    wiState.ref = w;
    walkIn.forEach(m => m.visible = false);
    if (w) { wiState.m = walkIn[w.look % walkIn.length]; wiState.m.visible = true; wiState.x = 19.5 + w.side * 17; wiState.z = 4.6; }
    else wiState.m = null;
  }
  if (w && wiState.m) {
    const goal = w.st === 'leave' ? {x:19.5 - w.side * 22, z:4.6} : {x:19.5, z:1.35};
    let gx = goal.x, gz = goal.z;
    if (w.st !== 'leave' && Math.abs(wiState.x - 19.5) > 0.3) gz = 4.6; /* jalan di jalan dulu, baru belok ke etalase */
    if (w.st === 'leave' && wiState.z < 4.4) gx = wiState.x;
    const dx = gx - wiState.x, dz = gz - wiState.z, d = Math.hypot(dx, dz), mv = d > 0.05;
    if (mv) { const s = Math.min(d, dt * 5.2); wiState.x += dx / d * s; wiState.z += dz / d * s; wiState.ph += s * 1.7; turnTo(wiState.m, Math.atan2(dx, dz), dt * 10); }
    else turnTo(wiState.m, Math.PI, dt * 8);
    wiState.m.position.set(wiState.x, 0, wiState.z);
    anim(wiState.m, wiState.ph, mv, T, 3, null);
  }
  /* kucing */
  {
    const c = catS, u = cat.userData;
    if (c.jump > 0) c.jump = Math.max(0, c.jump - dt * 2);
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
    let mv = false;
    if (!playing && view === 'night') { c.x = 2.2; c.z = 2.35; cat.rotation.y = 1.2; }
    else if (d > 0.08) { const s = Math.min(d, dt * 1.5); c.x += dx / d * s; c.z += dz / d * s; c.ph += s * 9; mv = true; turnTo(cat, Math.atan2(dx, dz), dt * 6); }
    else { c.wait -= dt; if (c.wait <= 0) { c.wait = rnd(2, 6); c.tx = rnd(4, 38); c.tz = rnd(1.6, 6.8); } }
    cat.position.set(c.x, Math.sin(c.jump * Math.PI) * 0.6 + (night > 0.6 && !playing ? 0 : 0), c.z);
    u.legs.forEach((l, i) => l.rotation.x = mv ? Math.sin(c.ph + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 : 0);
    u.tail.rotation.x = -0.7 + Math.sin(T * 3) * 0.25;
    u.tail.rotation.z = Math.sin(T * 2.2) * 0.4;
  }
  /* ayam */
  chickens.forEach((c, i) => {
    const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz), u = c.m.userData;
    if (d > 0.05) { const s = Math.min(d, dt * 1.2); c.x += dx / d * s; c.z += dz / d * s; turnTo(c.m, Math.atan2(dx, dz), dt * 8); u.h.rotation.x = 0; u.b.position.y = Math.abs(Math.sin(T * 14 + i)) * 0.04; }
    else { c.wait -= dt; u.h.rotation.x = Math.max(0, Math.sin(T * 7 + i * 2)) * 1.0; if (c.wait <= 0) { c.wait = rnd(1.5, 4); c.tx = rnd(42, 61); c.tz = rnd(-1.2, 1.4); if (playing && Math.abs(c.x - S.pl.x) < 8 && Math.random() < 0.3) SFX.cluck(); } }
    c.m.position.set(c.x, 0, c.z);
  });
  /* anak main layangan */
  anim(kid, 0, false, T, 4, 'kite');
  kite.position.set(42 + Math.sin(T * 0.35) * 3, 15 + Math.sin(T * 0.8) * 1.3, -17 + Math.cos(T * 0.3) * 1.5);
  kite.rotation.z = Math.sin(T * 1.3) * 0.25; kite.rotation.y = 0.5;
  {
    const a = new THREE.Vector3(46.5, 1.9, -4.45), b = kite.position, arr = kiteLine.geometry.attributes.position;
    for (let i = 0; i < 12; i++) { const t = i / 11; arr.setXYZ(i, lerp(a.x, b.x, t), lerp(a.y, b.y, t) - Math.sin(t * Math.PI) * 2.2, lerp(a.z, b.z, t)); }
    arr.needsUpdate = true;
  }
  /* hujan */
  if (rain.visible) {
    const cx = camT.x, cz = camT.z;
    for (let i = 0; i < RAIN_N; i++) {
      const d = rainD[i]; d[1] -= dt * 26; if (d[1] < 0) { d[1] = rnd(18, 24); d[0] = rnd(-28, 28); d[2] = rnd(-22, 18); }
      const x = cx + d[0], z = cz + d[2];
      rainPos.set([x, d[1], z, x - 0.08, d[1] + 0.7, z], i * 6);
    }
    rainGeo.attributes.position.needsUpdate = true;
  }
  /* sorotan & panah */
  const st = stationsSafe();
  if (playing && near && st[near]) {
    const s = st[near], r = (s.r || 2.1) * 0.62 * (1 + Math.sin(T * 6) * 0.06);
    ring.visible = true; ring.position.x = s.x; ring.position.z = s.z; ring.scale.setScalar(r);
  } else ring.visible = false;
  const ht = playing && S.day <= 4 ? hintTarget() : null;
  if (ht && ht !== near && st[ht]) { arrow.visible = true; arrow.position.set(st[ht].x, 3.7 + Math.sin(T * 5) * 0.25, st[ht].z); arrow.rotation.y += dt * 2; }
  else arrow.visible = false;
  if (tapMark.material.opacity > 0) { tapMark.material.opacity = Math.max(0, tapMark.material.opacity - dt * 1.5); tapMark.scale.multiplyScalar(1 + dt * 0.8); }
}

function updateCamera(dt, playing) {
  const portrait = VW / VH < 0.85;
  if (playing) {
    camT.lerp(new THREE.Vector3(Math.max(-1, Math.min(85, S.pl.x)), 1.0, S.pl.z - 1.2), Math.min(1, dt * 6));
    const off = portrait ? new THREE.Vector3(0, 17, 13.5) : new THREE.Vector3(0, 13, 12);
    camP.copy(camT).add(off); camLook.copy(camT);
    camera.position.lerp(camP, Math.min(1, dt * 8));
  } else {
    let p, t;
    if (view === 'start') { const x = 24 + Math.sin(T * 0.05) * 18; p = [x, 9.5, 23]; t = [x + 1, 2.2, -3]; }
    else if (view === 'story') { p = [12 + Math.sin(T * 0.08) * 3, 5.2, 12]; t = [14, 2, -3]; }
    else if (view === 'night') { p = [6 + Math.sin(T * 0.06) * 3, 4.8, 11]; t = [8, 1.8, -1.5]; }
    else { p = [15 + Math.sin(T * 0.07) * 7, 11.5, 22]; t = [15, 1.2, -3]; }
    if (portrait) { p[1] += 3; p[2] += 8; }
    camP.set(...p); camT.set(...t);
    camera.position.lerp(camP, Math.min(1, dt * 1.6));
    camLook.lerp(camT, Math.min(1, dt * 1.6));
  }
  const fov = portrait ? 55 : 42;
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
      const y = k === 'agen' ? 4.2 : k === 'bapak' ? 2.4 : k === 'kucing' ? 1.1 : 3.1;
      label('st-' + k, 'st' + (near === k ? ' on' : ''), s.l, s.x, y, s.z);
    }
    const pl = S.pl;
    const carry = Object.keys(S.carry).filter(k => S.carry[k] > 0).map(k => (S.carry[k] > 1 ? S.carry[k] + '×' : '') + PID[k].e).join(' ');
    const ch = S.chats.length ? '<span style="color:#dc2626">💬' + S.chats.length + '</span>' : '';
    if (carry || ch) label('pl', 'bub', ch + (ch && carry ? ' ' : '') + carry, pl.x, 2.95 + (S.hand.length ? 0.4 : 0), pl.z);
    if (S.agenWait > 0) label('agw', 'tag', '⏳ antri ' + Math.ceil(S.agenWait) + 's<div class="pb"><i style="width:' + Math.round((1 - S.agenWait / S.agenMax) * 100) + '%;background:#16a34a"></i></div>', pl.x, 3.6 + (S.hand.length ? 0.5 : 0), pl.z);
    if (S.orders.length) label('meja', 'bub', '📝' + S.orders.length, 12.5, 2.4 + Math.sin(T * 4) * 0.08, -4.6);
    if (S.queue && S.t < DAY * AGEN_CLOSE) label('q', 'tag', 'antrean ' + S.queue, 70.5, 2.4, 1.2);
    if (S.t >= DAY * AGEN_CLOSE) label('tutup', 'shut', 'TUTUP', 74, 4.0, 0);
    if (near === 'rak') label('rakinfo', 'tag', P.filter(p => S.day >= p.ud).map(p => p.e + S.stock[p.id]).join(' '), 5.5, 4.35, -5.6);
    if (S.outbox.length) label('ob', 'tag', '📦 ' + S.outbox.length + ' siap', 26, 2.0, -5.4);
    const w = S.walk;
    if (w && wiState.m) {
      if (w.st === 'wait') { const k = w.pat / w.patMax; label('wi', 'bub', PID[w.pid].e + ' <small>' + w.name + '</small><div class="pb"><i style="width:' + Math.round(k * 100) + '%;background:' + (k < 0.3 ? '#dc2626' : k < 0.6 ? '#f59e0b' : '#16a34a') + '"></i></div>', wiState.x, 2.75, wiState.z); }
      else if (w.st === 'leave' && w.mood) label('wi', 'bub', w.mood === 'happy' ? '😊' : '😞', wiState.x, 2.75, wiState.z);
    }
    cBikes.forEach((b, i) => { if (b.id !== null && b.c && b.m.visible) { const k = Math.max(0, b.c.wait / 45); label('cb' + i, 'tag', b.c.name + '<div class="pb"><i style="width:' + Math.round(k * 100) + '%;background:' + (b.c.wait < 10 ? '#dc2626' : '#16a34a') + '"></i></div>', b.x, 2.9, 2.6); } });
    /* Pak Darto kadang nyeletuk sendiri */
    if (!SAY.bapak && Math.random() < dt / 30 && Math.hypot(pl.x - 2, pl.z - 2) < 12) SAY.bapak = {text:['Laris, Nak?', 'Ngopi dulu sini...', 'Jangan lupa makan, ya.', 'Kucingnya lapar tuh.', 'Agen tutup sore lho!'][Math.floor(Math.random() * 5)], t:3.5};
  }
  for (const k in SAY) {
    const s = SAY[k]; s.t -= dt;
    if (s.t <= 0) { delete SAY[k]; continue; }
    if (k === 'bapak') label('say-bapak', 'say', '👴 ' + s.text, 1.35, 2.6, 1.4, Math.min(1, s.t * 2));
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
  [texTokoku, texAgen, texKurir, texArah, texSiap, texPromo, texTutup].forEach(x => x.redraw(x.draw));
  clockShown = -1; dayShown = -1;
});
boot();
