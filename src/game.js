/* Olshop Simulator 3D: logika game.
   Diturunkan dari prototipe v0.5 (legacy/v0.5.html). Aturan main, angka, cerita Dina tetap sama.
   Yang baru: dunia 3D (src/world3d.js), gerak 2 arah, pembeli langsung di etalase, kucing, Pak Darto, suara, simpan otomatis. */
const $ = s => document.querySelector(s);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const fmt = n => 'Rp' + Math.round(n) + 'rb';
const NAMES = ['Rina','Budi','Sari','Dimas','Putri','Joko','Ayu','Fajar','Nisa','Eko','Tika','Rizky'];
const P = [
  {id:'kaos', n:'Kaos polos', e:'👕', cost:20, base:45, pk:'plastik', ud:1},
  {id:'case', n:'Case HP', e:'📱', cost:12, base:35, pk:'plastik', ud:1},
  {id:'gelas', n:'Gelas keramik', e:'☕', cost:18, base:50, pk:'bubble', ud:2},
  {id:'tas', n:'Tas selempang', e:'👜', cost:40, base:95, pk:'kardus', ud:3},
  {id:'serum', n:'Serum wajah', e:'🧴', cost:25, base:70, pk:'bubble', ud:4}
];
const PID = Object.fromEntries(P.map(p => [p.id, p]));
const PK = {plastik:{n:'Plastik', c:1, r:0}, kardus:{n:'Kardus', c:3, r:1}, bubble:{n:'Kardus + bubble', c:5, r:2}};
const UPG = [
  {k:'pickup', n:'Langganan kurir jemput', cost:150, d:'Kurir datang ke depan kios dan antri. Nggak perlu jalan jauh ke agen'},
  {k:'meja', n:'Meja packing rapi', cost:90, d:'Kemasan yang tepat disorot otomatis'},
  {k:'printer', n:'Printer resi thermal', cost:140, d:'Resi tercetak otomatis'},
  {k:'lakban', n:'Bubble & lakban grosir', cost:100, d:'Biaya kemasan turun 40%'},
  {k:'ring', n:'Ring light & foto produk', cost:160, d:'Chat masuk 20% lebih sering'},
  {k:'wifi', n:'Wi-Fi kencang', cost:120, d:'Sabar pembeli habis 25% lebih lambat'},
  {k:'kipas', n:'Kipas angin', cost:80, d:'Energi terkuras 30% lebih pelan'},
  {k:'kopi', n:'Mesin kopi', cost:110, d:'Makan dan ngopi memulihkan +40% energi'},
  {k:'cctv', n:'CCTV meja packing', cost:200, d:'Retur nakal lebih gampang ditolak'},
  {k:'sandal', n:'Sandal jepit baru', cost:70, d:'Jalan 20% lebih cepat. Bolak-balik ke agen jadi enteng'}
];
const CH = [
  {n:'Daftar ulang kuliah Dina', amt:350, day:6, thanks:'Uangnya udah masuk, Kak! Aku resmi jadi mahasiswa! Makasih banyak 🥹',
   intro:'Kak, aku keterima kuliah di kota! 😭 Tapi daftar ulangnya mahal ya... Maaf bikin Kakak repot.'},
  {n:'SPP semester Dina', amt:700, day:12, thanks:'SPP lunas! Dosenku baik-baik, Kak. Aku janji belajar yang rajin.',
   intro:'Kak, tagihan SPP semester pertama sudah keluar. Aku nggak enak minta terus...'},
  {n:'Laptop dan biaya KKN Dina', amt:1000, day:18, thanks:'Laptopnya udah kupakai nugas, Kak! Kakak jangan lupa istirahat ya.',
   intro:'Kak, tugas kuliahku makin banyak, aku butuh laptop. Terus bentar lagi ada KKN juga...'},
  {n:'DP ruko biar tokomu punya alamat', amt:1600, day:24, thanks:'Kak... kita punya ruko sendiri! Makasih udah kerja keras demi aku. Aku sayang Kakak.',
   intro:'Kak, kata temanku ada ruko kecil di depan pasar yang bisa dicicil. Biar toko Kakak punya alamat sendiri!'}
];
const NEWS = {
  2:'🏷️ Produk baru: gelas keramik. Mulai hari ini pembeli suka menawar harga. 🧍 Warga kampung juga mulai mampir beli langsung di etalase depan kios!',
  3:'📦 Produk baru: tas selempang. Pembeli bisa menagih paket, dan kejadian harian (hujan, listrik mati) mulai muncul.',
  4:'🧴 Produk baru: serum wajah. Mulai hari ini ada pembeli yang minta retur.',
  5:'🧑‍💼 Reseller mulai datang borongan.'
};
const WD = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
const EVT = {
  hujan:'🌧️ Hujan deras: orang rebahan di rumah dan belanja online, pembeli lebih ramai.',
  listrik:'🔌 Mati listrik: resi harus ditulis manual (kecuali kamu punya printer resi).',
  kembar:'🎉 Tanggal kembar! Pembeli membanjir dan banyak yang minta potongan harga.',
  kurir:'🚚 Kurir lagi kacau: kurir datang telat dan antrean agen lebih panjang.'
};
const COUR = ['KurirKilat', 'PaketCepat', 'ExpressKu', 'Si Motor'];
const TIPS = [
  'Gelas sama serum itu pecah belah, Nak. Bungkus pakai bubble, jangan pelit!',
  'Tas mah cukup kardus. Kaos sama case HP plastik aja udah aman.',
  'Agen tutup sore. Kalau udah jam 4-an, buruan antar paketnya.',
  'Bawa paket ke agen sekalian tiga-tiga, biar nggak bolak-balik.',
  'Chat jangan didiemin lama-lama. Pembeli sekarang nggak sabaran.',
  'Kalau capek, malamnya makan sama ngopi. Energi itu modal juga.',
  'Harga kemahalan bikin orang nawar terus. Kemurahan, ya untungnya tipis.',
  'Upgrade kurir jemput itu enak, Nak. Kurirnya yang datang ke sini.',
  'Hari Minggu tutup. Pakai buat kulakan dan atur strategi.',
  'Live TikTok sekali sehari lumayan buat tambahan, tapi chat di toko tetap jalan.',
  'Itu kucing suka dielus. Lumayan bikin semangat lagi.',
  'Sisihkan uang buat Dina dari awal. Jangan nunggu mepet tenggat.'
];
let DAY = 240;
const LIVE = 30, LIVING = 10, CARRY = 6, HAND = 3, AGEN_CLOSE = 0.85, MAXCHAT = 3;
const SPEEDS = [['Santai', 360], ['Normal', 240], ['Cepat', 150]];
/* Dunia 3D: 1 unit = 20px dunia lama. Kecepatan jalan 170px/s jadi 8.5 u/s. */
const SPD = 8.5, PR = 0.42;
const BOUNDS = {x0:-0.4, x1:84, z0:-6.1, z1:8.6};
/* benda padat (kotak xz): kios, rak, meja, etalase, rumah, agen, sawah, bangku, pohon */
const SOLIDS = [
  [-1.4, -7.4, -0.6, 0.6], [30.6, -7.4, 31.4, 0.6], [-1.4, -7.4, 31.4, -6.6], // dinding kios
  [2.9, -6.7, 8.1, -5.2],   // rak
  [10.4, -5.4, 14.6, -3.9], // meja packing
  [17, -0.7, 22, 0.3],      // etalase
  [24.3, -6.7, 27.7, -5.3], // rak kirim
  [0.2, 1.0, 3.6, 1.9],     // bale-bale
  [33, -9.5, 40.2, -3],     // rumah tetangga
  [41.6, -30, 62.4, -1.9],  // sawah
  [67.8, -8.4, 80.2, -0.6], // agen
  [81.5, -9, 92, -2],       // rumah ujung
  [-0.6, 7.6, 84.5, 9.4]    // selokan seberang
];
const POLES = [[64.8, -3.2]]; /* batang pohon besar dekat agen */

let S, timer = null, hubTab = 'kulakan', pk = null, live = null, liveTimer = null;
let padOpen = false, padTab = 'chat', rakOpen = false, packOpen = false;
let worldOn = false, near = null, storyCur = null;
const keys = {}, joy = {x:0, y:0};

const wd = () => (S.day - 1) % 7;
const closed = () => wd() === 6;
const u = k => !!S.up[k];
const lvl = () => Math.min(5, 1 + Math.floor(Object.keys(S.up).length / 2));
const rent = () => [100, 100, 200, 200, 300][lvl() - 1];
const avg = () => S.ratings.reduce((a, b) => a + b, 0) / S.ratings.length;
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const itemsTxt = its => its.map(i => i.q + '× ' + i.p.e + ' ' + i.p.n).join(', ');
const priceOf = its => its.reduce((a, i) => a + S.price[i.p.id] * i.q, 0);
const carryTotal = () => Object.values(S.carry).reduce((a, b) => a + b, 0);
const UP = () => P.filter(p => S.day >= p.ud);
const clockMin = () => 480 + Math.floor(Math.min(1, S.t / DAY) * 540);
const clockTxt = () => { const m = clockMin(); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const R3 = () => window.R || {};

function newGame() {
  S = {day:1, money:630, energy:100, ratings:[5,4,5,4], stock:{kaos:4, case:4, gelas:0, tas:0, serum:0}, price:{}, deliv:[], up:{},
       ch:0, chDue:CH[0].day, chAmt:CH[0].amt, chPen:false, neg:0, rush:false, chats:[], orders:[], t:0, nid:1, today:[],
       phase:'hub', evDay:0, ev:null, notes:[], story:['intro'], sold:0, lost:0, moneyStart:630, nightUsed:{},
       pl:{x:15, z:-2.2, a:Math.PI, tx:null, tz:null, ph:0, mv:false}, carry:{}, hand:[], outbox:[], couriers:[], csched:[], ci:0,
       queue:2, queueT:0, agenWait:0, agenMax:1, liveUsed:false, first:false,
       walk:null, walkT:12, walkSold:0, catT:-99, totalSold:0};
  P.forEach(p => S.price[p.id] = p.base);
}

/* ---------- simpan otomatis tiap pagi ---------- */
const SAVE = 'olshop3d-save-v1';
function saveGame() { try { localStorage.setItem(SAVE, JSON.stringify({S, DAY})); } catch (e) {} }
function loadSave() { try { const d = JSON.parse(localStorage.getItem(SAVE)); return d && d.S && d.S.day ? d : null; } catch (e) { return null; } }
function clearSave() { try { localStorage.removeItem(SAVE); } catch (e) {} }
function continueGame() {
  const d = loadSave(); if (!d) return begin();
  S = d.S; DAY = d.DAY || 240;
  S.walk = null; S.chats = []; S.orders = []; S.outbox = []; S.hand = []; S.carry = S.carry || {};
  showHub();
}

function toast(t, kind) {
  const d = document.createElement('div');
  d.className = 'toast ' + (kind || '');
  d.textContent = t;
  const box = $('#toasts');
  box.appendChild(d);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => d.remove(), 2600);
  if (kind === 'good') SFX.good(); else if (kind === 'bad') SFX.bad();
}
function toggleMute() { const on = SFX.toggle(); $('#bMute').textContent = on ? '🔊' : '🔇'; }

let hudB = 0;
function hud() {
  $('#hud').hidden = false;
  $('#bMute').textContent = SFX.on ? '🔊' : '🔇';
  const clock = S.phase === 'jual' ? ' · ' + clockTxt() : '';
  $('#hDay').textContent = '📅 Hari ' + S.day + ' ' + WD[wd()] + clock + ' · Lv' + lvl();
  $('#hMoney').textContent = '💰 ' + fmt(S.money);
  $('#hRate').textContent = '★ ' + avg().toFixed(1);
  $('#hEn').textContent = '⚡' + Math.round(S.energy) + '%';
  $('#hEnBar').style.width = Math.round(S.energy) + '%';
  $('#hEnBar').style.background = S.energy < 20 ? '#ef4444' : '#facc15';
  const g = $('#hGoal');
  if (S.ch < CH.length) {
    const ok = S.money >= S.chAmt;
    g.textContent = '🎓 Dina butuh ' + fmt(S.chAmt) + ' s/d hari ' + S.chDue + (ok ? ' · ✅ cukup! kirim via HP › Dina' : ' · kurang ' + fmt(S.chAmt - S.money));
  } else g.textContent = '🎓 Semua bab selesai!';
  const hb = Math.round($('#hud').getBoundingClientRect().bottom);
  if (hb !== hudB) { hudB = hb; document.documentElement.style.setProperty('--hudb', hb + 'px'); }
  $('#barFill').style.width = (S.phase === 'jual' ? Math.min(100, S.t / DAY * 100) : 0) + '%';
}

function rate(n, why) {
  S.ratings.push(n);
  if (S.ratings.length > 25) S.ratings.shift();
  S.today.push(n);
  toast(stars(n) + ' ' + why, n >= 4 ? 'good' : n <= 2 ? 'bad' : '');
  hud();
}
function spend(e) { S.energy = clamp(S.energy - e * (u('kipas') ? 0.7 : 1), 0, 100); }
function closeModal() { $('#modal').hidden = true; padOpen = false; rakOpen = false; packOpen = false; }
function plPos(dy) { return {x:S.pl.x, y:dy || 2.7, z:S.pl.z}; }
function fx(text, col, pos, delay) { if (R3().fx) R3().fx(text, col || '#2b2118', pos || plPos(), delay || 0); }

/* panel di atas dunia 3D (pagi, malam, cerita, akhir) */
function panel(html, opt) {
  opt = opt || {};
  const s = $('#screen');
  s.hidden = false;
  s.className = 'panel' + (opt.top ? ' top' : '');
  s.innerHTML = html;
  s.scrollTop = 0;
  $('#play').hidden = true;
  if (R3().menu) R3().menu(opt.f === undefined ? 0.08 : opt.f, opt.view);
}

/* ================= Cerita ================= */
function storyPages(id) {
  if (id === 'intro') return [
    {w:'📖 Cerita', t:'Kamu baru lulus SMA dan sekarang jaga sebuah kios kecil di kampung. Jualannya lewat marketplace "Tokoku". Orang tuamu sudah nggak ada, jadi kamu tinggal berdua dengan adikmu, Dina.'},
    {w:'💬 Dina', t:CH[0].intro + ' Daftar ulangnya ' + fmt(CH[0].amt) + ', paling lambat hari ke-' + CH[0].day + '.'},
    {w:'💭 Kamu', t:'Tenang, Din. Kakak jual kaos dan case HP dulu. Hari pertama santai: tunggu chat masuk, buka HP, ambil barang di rak, packing di meja, lalu antar ke agen ekspedisi di ujung jalan.'}
  ];
  const i = +id.slice(2), pages = [{w:'💬 Dina', t:CH[i].thanks}];
  if (CH[i + 1]) pages.push({w:'💬 Dina', t:CH[i + 1].intro + ' Butuh ' + fmt(CH[i + 1].amt) + ' sebelum hari ke-' + CH[i + 1].day + '.'});
  else pages.push({w:'📖 Cerita', t:'Toko kecilmu sekarang punya alamat sendiri, dan Dina tinggal fokus kuliah. Tamat. Terima kasih sudah main!'});
  return pages;
}
function playStories(then) {
  if (!S.story.length) return then();
  storyCur = {pages:storyPages(S.story.shift()), i:0, then};
  renderStory();
}
function renderStory() {
  const p = storyCur.pages[storyCur.i], last = storyCur.i >= storyCur.pages.length - 1;
  panel('<div class="card story"><div class="who">' + p.w + '</div><div class="msg" style="font-size:17px">' + p.t + '</div></div>' +
    '<button class="big" onclick="storyNext()">' + (last ? 'Lanjut' : 'Berikutnya ›') + '</button>', {f:0.72, view:'story'});
}
function storyNext() {
  if (!storyCur) return;
  SFX.click();
  storyCur.i++;
  if (storyCur.i >= storyCur.pages.length) { const f = storyCur.then; storyCur = null; f(); }
  else renderStory();
}

/* ================= Layar awal ================= */
function showStart() {
  S = null;
  stopWorld();
  $('#hud').hidden = true;
  const sv = loadSave();
  panel(
    '<div class="logo"><span class="ic">🛍️</span><div><h1>Olshop Simulator 3D</h1><small>Kios kampung · jualan online · biayai kuliah Dina</small></div></div>' +
    '<p>Kamu penjual baru di <b>Tokoku</b>. Adikmu, Dina, mulai kuliah dan butuh biaya. Modal Rp630rb dan sebuah kios kecil di kampung.</p>' +
    '<ul class="how">' +
    '<li><b>Jalan</b>: joystick kiri bawah, WASD/panah, atau klik/tap tanah. Dekati benda lalu tekan tombol aksi (E / Spasi).</li>' +
    '<li><b>HP</b> 📱 (Q, bisa dibuka di mana saja): balas chat, kulakan, atur harga, upgrade, Live TikTok, kirim uang ke Dina.</li>' +
    '<li><b>Rak</b>: ambil barang sesuai pesanan. <b>Meja packing</b>: masukkan barang, pilih kemasan, tulis resi. Waktu berhenti saat di rak atau meja packing.</li>' +
    '<li><b>Antar paket</b> ke agen ekspedisi di ujung jalan kampung (antri, tutup sore). Upgrade "kurir jemput" biar kurir yang datang.</li>' +
    '<li>🧍 Warga kampung kadang mampir ke <b>etalase</b>. 🐱 Kucing bisa dielus. 👴 Pak Darto suka kasih tips.</li>' +
    '<li>Minggu toko tutup dan sewa kos ditagih. Rugi 3 hari berturut-turut berarti bangkrut. Kirim uang ke Dina sebelum tenggat tiap bab.</li></ul>' +
    (sv ? '<button class="big alt" onclick="continueGame()">▶ Lanjutkan (hari ' + sv.S.day + ')</button>' : '') +
    '<button class="big" onclick="begin()">' + (sv ? 'Main dari awal' : 'Mulai jualan') + '</button>' +
    '<p class="mute" style="text-align:center">Prototipe v0.6 3D · marketplace fiktif "Tokoku" · angka belum diseimbangkan</p>',
    {top:true, f:0.7, view:'start'});
}
function begin() { SFX.click(); newGame(); showHub(); }

/* ================= Konten HP (dipakai pagi dan siang) ================= */
function bodyKulakan() {
  const f = S.rush ? 1.25 : 1;
  return '<button class="act" style="margin-bottom:10px" ' + (closed() ? 'disabled' : '') + ' onclick="toggleRush()">' +
    (S.rush ? '☑' : '☐') + ' Kurir kilat (+25%, tiba sekitar jam 12:00 hari ini)</button>' +
    UP().map(p => {
      const c = Math.round(p.cost * f * 10) / 10;
      return '<div class="prow"><div style="font-size:26px">' + p.e + '</div><div class="n">' + p.n +
        '<br><small>Modal ' + fmt(c) + ' · rak <b>' + S.stock[p.id] + '</b> · di jalan ' + incoming(p.id) + '</small></div>' +
        '<button ' + (S.money < c ? 'disabled' : '') + ' onclick="orderStock(\'' + p.id + '\',1)">+1</button>' +
        '<button ' + (S.money < c * 5 ? 'disabled' : '') + ' onclick="orderStock(\'' + p.id + '\',5)">+5</button></div>';
    }).join('') +
    '<p class="mute">Uang dipotong sekarang. Pesanan biasa tiba besok pagi. Stok habis berarti pesanan nggak bisa dikirim.</p>';
}
function bodyHarga() {
  return UP().map(p => {
    const pr = S.price[p.id];
    return '<div class="prow"><div style="font-size:26px">' + p.e + '</div><div class="n">' + p.n +
      '<br><small>Modal ' + fmt(p.cost) + ' · harga pasar ' + fmt(p.base) + '</small></div>' +
      '<button onclick="setPrice(\'' + p.id + '\',-5)">−</button><b style="min-width:62px;text-align:center">' + fmt(pr) + '</b>' +
      '<button onclick="setPrice(\'' + p.id + '\',5)">+</button></div>';
  }).join('') + '<p class="mute">Lebih murah dari pasar: lebih laris. Lebih mahal: untung per barang naik, tapi lebih banyak yang menawar dan kabur. Pembeli langsung di etalase juga bisa batal kalau kemahalan.</p>';
}
function bodyUpgrade() {
  return '<p class="mute">Level toko ' + lvl() + ' · sewa kos ' + fmt(rent()) + ' tiap Minggu malam (naik seiring level).</p>' +
    UPG.map(g =>
      '<div class="prow"><div class="n"><b>' + g.n + '</b><br><small>' + g.d + '</small></div>' +
      (u(g.k) ? '<span>✔</span>' : '<button ' + (S.money < g.cost ? 'disabled' : '') + ' onclick="buyUpg(\'' + g.k + '\')">' + fmt(g.cost) + '</button>') + '</div>').join('');
}
function bodyCerita() {
  const c = CH[S.ch];
  return '<div class="card"><div class="who">Bab ' + (S.ch + 1) + ' dari ' + CH.length + '</div><div class="msg"><b>' + c.n + '</b><br>' +
    'Butuh ' + fmt(S.chAmt) + ' sebelum akhir hari ke-' + S.chDue + ' (' + Math.max(0, S.chDue - S.day) + ' hari lagi).' +
    (S.chPen ? '<br><span style="color:var(--bad)">Sudah telat sekali: biaya naik 10%.</span>' : '') + '</div>' +
    '<button class="act" ' + (S.money < S.chAmt ? 'disabled' : '') + ' onclick="payChapter()">Kirim ' + fmt(S.chAmt) + ' ke Dina</button></div>' +
    '<p class="mute">Kirim kapan saja, nggak harus nunggu tenggat.</p>';
}
function incoming(pid) { return S.deliv.filter(d => d.pid === pid).reduce((a, d) => a + d.q, 0); }

function refresh() {
  if (S.phase === 'hub') renderHub();
  else if (S.phase === 'jual') { if (padOpen && !live) renderPad(); renderOrds(); updateAct(); hud(); }
}
function toggleRush() { S.rush = !S.rush; SFX.click(); refresh(); }
function orderStock(pid, q) {
  const c = PID[pid].cost * (S.rush ? 1.25 : 1) * q;
  if (S.money < c) return;
  S.money -= c;
  S.deliv.push({pid, q, day:S.rush ? S.day : S.day + 1, when:S.rush ? 'siang' : 'pagi'});
  SFX.coin();
  hud(); refresh();
}
function setPrice(pid, d) {
  const p = PID[pid];
  S.price[pid] = clamp(S.price[pid] + d, p.cost + 3, Math.round(p.base * 1.5));
  SFX.click();
  refresh();
}
function buyUpg(k) {
  const g = UPG.find(x => x.k === k);
  if (S.money < g.cost || u(k)) return;
  S.money -= g.cost;
  S.up[k] = true;
  toast('🔧 ' + g.n + ' terpasang', 'good');
  hud(); refresh();
}
function finishGame(kind) {
  clearInterval(timer); clearInterval(liveTimer); live = null;
  stopWorld(); closeModal();
  clearSave();
  if (kind === 'menang') playStories(() => showEnd('menang')); else showEnd(kind);
}
function payChapter() {
  if (S.money < S.chAmt) return;
  S.money -= S.chAmt;
  S.story.push('th' + S.ch);
  S.ch++;
  toast('💌 Uang terkirim ke Dina. Terima kasih, Kak!', 'good');
  SFX.win();
  if (S.ch >= CH.length) return finishGame('menang');
  S.chDue = Math.max(CH[S.ch].day, S.day + 3);
  S.chAmt = CH[S.ch].amt;
  S.chPen = false;
  hud();
  if (S.phase === 'hub') showHub(); else refresh();
}

/* ================= Pagi ================= */
function rollEvent() {
  if (S.day < 3 || closed()) return null;
  const r = Math.random();
  return r < 0.2 ? 'hujan' : r < 0.35 ? 'listrik' : r < 0.5 ? 'kembar' : r < 0.62 ? 'kurir' : null;
}
function showHub() {
  S.phase = 'hub';
  stopWorld();
  closeModal();
  if (S.evDay !== S.day) {
    S.evDay = S.day;
    S.ev = rollEvent();
    S.notes = [];
    if (NEWS[S.day]) S.notes.push(NEWS[S.day]);
    UP().filter(p => p.ud === S.day && S.day > 1).forEach(p => { S.stock[p.id] += 2; S.notes.push('🎁 Supplier kasih 2 sampel gratis: ' + p.n + '.'); });
    if (S.day === 2) S.notes.push('💡 Capek jalan ke agen? Upgrade "kurir jemput" atau "sandal jepit baru" di tab Upgrade.');
    const got = S.deliv.filter(d => d.when === 'pagi' && d.day <= S.day);
    got.forEach(d => S.stock[d.pid] += d.q);
    S.deliv = S.deliv.filter(d => !got.includes(d));
    if (got.length) S.notes.push('📦 Kurir mengantar stok pesananmu pagi ini.');
  }
  saveGame();
  playStories(renderHub);
}
function renderHub() {
  hud();
  const tabs = [['kulakan','🛒 Kulakan'], ['harga','🏷️ Harga'], ['upgrade','🔧 Upgrade'], ['cerita','📖 Dina']];
  const body = hubTab === 'kulakan' ? bodyKulakan() : hubTab === 'harga' ? bodyHarga() : hubTab === 'upgrade' ? bodyUpgrade() : bodyCerita();
  const keepScroll = $('#screen').scrollTop;
  panel(
    '<h2>☀️ Pagi hari ' + S.day + ' (' + WD[wd()] + ')</h2>' +
    S.notes.map(n => '<div class="banner">' + n + '</div>').join('') +
    (S.ev ? '<div class="banner">' + EVT[S.ev] + '</div>' : '') +
    (closed() ? '<div class="banner">🛌 Hari Minggu: toko tutup. Kulakan, atur strategi, lalu manfaatkan malam.</div>' : '') +
    '<div class="mute" style="margin-top:0">Kecepatan hari:</div><div class="tabs">' + SPEEDS.map(x => '<button class="' + (DAY === x[1] ? 'on' : '') + '" onclick="setSpeed(' + x[1] + ')">' + x[0] + ' (' + Math.round(x[1] / 60 * 10) / 10 + ' mnt)</button>').join('') + '</div>' +
    '<div class="tabs">' + tabs.map(t => '<button class="' + (hubTab === t[0] ? 'on' : '') + '" onclick="setHub(\'' + t[0] + '\')">' + t[1] + '</button>').join('') + '</div>' +
    body +
    '<button class="big" onclick="' + (closed() ? 'closedDay()' : 'startDay()') + '">' + (closed() ? 'Lanjut ke malam 🌙' : 'Buka toko 🏪') + '</button>',
    {f:0.06, view:'hub'});
  $('#screen').scrollTop = keepScroll;
}
function setHub(t) { hubTab = t; SFX.click(); renderHub(); $('#screen').scrollTop = 0; }
function setSpeed(v) { DAY = v; SFX.click(); renderHub(); }

/* ================= Siang: dunia 3D ================= */
function startDay() {
  SFX.click();
  S.phase = 'jual';
  S.t = 0; S.chats = []; S.orders = []; S.today = [];
  S.first = S.day === 1;
  S.spawnT = S.first ? 3 : 6;
  S.moneyStart = S.money; S.sold = 0; S.lost = 0; S.walkSold = 0;
  S.returAt = S.day >= 4 ? (0.25 + Math.random() * 0.5) * DAY : 9999; S.re = false;
  S.pl = {x:15, z:-2.2, a:Math.PI, tx:null, tz:null, ph:0, mv:false};
  S.carry = {}; S.hand = []; S.outbox = []; S.couriers = []; S.ci = 0; S.agenWait = 0; S.queue = 1 + Math.floor(Math.random() * 3); S.queueT = 8;
  S.liveUsed = false; S.agenWarned = false;
  S.walk = null; S.walkT = 10 + Math.random() * 10; S.catT = -99;
  near = null;
  const d = S.ev === 'kurir' ? 25 : 0;
  S.csched = [0.3, 0.5, 0.7].map(x => x * DAY + d + Math.random() * 6);
  $('#screen').hidden = true;
  $('#play').hidden = false;
  $('#ords').hidden = innerWidth < 700;
  startWorld();
  renderOrds();
  hud();
  clearInterval(timer);
  timer = setInterval(tick, 100);
}
function closedDay() {
  S.today = []; S.moneyStart = S.money; S.sold = 0; S.lost = 0; S.walkSold = 0; S.chats = []; S.orders = [];
  showNight();
}
function toggleOrds() { const o = $('#ords'); o.hidden = !o.hidden; SFX.click(); }

/* ----- Dunia: stasiun, input, gerak ----- */
const ST_BASE = {
  rak:{x:5.5, z:-4.4, l:'🗄️ Rak barang'},
  meja:{x:12.5, z:-3.1, l:'🧰 Meja packing'},
  kasir:{x:19.5, z:-1.5, l:'🏪 Etalase'},
  outbox:{x:26, z:-4.4, l:'📦 Rak kirim'},
  bapak:{x:2, z:2.8, l:'👴 Pak Darto', r:1.7},
  agen:{x:66.2, z:1.3, l:'🏤 Agen ekspedisi', r:2.8}
};
function stations() {
  const o = Object.assign({}, ST_BASE);
  if (u('pickup')) o.kurir = {x:34.5, z:2.2, l:'🛵 Zona kurir', r:2.4};
  const c = R3().catPos && R3().catPos();
  if (c) o.kucing = {x:c.x, z:c.z, l:'🐱', r:1.5, small:true};
  return o;
}
function startWorld() {
  worldOn = true;
  if (R3().play) R3().play();
}
function stopWorld() { worldOn = false; keys.w = keys.a = keys.s = keys.d = false; }

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowleft','arrowright','arrowup','arrowdown','a','d','w','s'].includes(k)) { keys[k] = true; if (worldOn) e.preventDefault(); }
  if (!worldOn || !S) return;
  if (k === 'escape') {
    if (padOpen) closePad(); else if (rakOpen) closeRak(); else if (packOpen) closePack();
    return;
  }
  if (padOpen || rakOpen || packOpen) return;
  if (k === 'e' || k === ' ' || k === 'enter') { doAct(); e.preventDefault(); }
  if (k === 'q' || k === 'tab') { openPad(); e.preventDefault(); }
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

/* joystick sentuh */
(function setupJoy() {
  const base = $('#joy'), knob = $('#knob');
  let id = null;
  const set = e => {
    const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2 - 10;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx = dx / l * R; dy = dy / l * R; }
    joy.x = dx / R; joy.y = dy / R;
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  };
  const end = () => { id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  base.addEventListener('pointerdown', e => { id = e.pointerId; base.setPointerCapture(id); set(e); e.preventDefault(); });
  base.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); });
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
})();

function collide(pl) {
  pl.x = clamp(pl.x, BOUNDS.x0, BOUNDS.x1);
  pl.z = clamp(pl.z, BOUNDS.z0, BOUNDS.z1);
  for (const b of SOLIDS) {
    const cx = clamp(pl.x, b[0], b[2]), cz = clamp(pl.z, b[1], b[3]);
    const dx = pl.x - cx, dz = pl.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= PR * PR) continue;
    if (d2 > 1e-6) { const d = Math.sqrt(d2); pl.x = cx + dx / d * PR; pl.z = cz + dz / d * PR; }
    else {
      const o = [pl.x - b[0], b[2] - pl.x, pl.z - b[1], b[3] - pl.z], m = Math.min(...o);
      if (m === o[0]) pl.x = b[0] - PR; else if (m === o[1]) pl.x = b[2] + PR; else if (m === o[2]) pl.z = b[1] - PR; else pl.z = b[3] + PR;
    }
  }
  for (const p of POLES) {
    const dx = pl.x - p[0], dz = pl.z - p[1], d = Math.hypot(dx, dz), r = PR + 0.25;
    if (d < r && d > 1e-6) { pl.x = p[0] + dx / d * r; pl.z = p[1] + dz / d * r; }
  }
}

let stepT = 0;
/* dipanggil tiap frame oleh renderer 3D */
function worldStep(dt) {
  if (!S || S.phase !== 'jual' || !worldOn) return;
  const pl = S.pl, blocked = padOpen || rakOpen || packOpen;
  let mx = 0, mz = 0;
  if (!blocked) {
    mx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0) + joy.x;
    mz = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0) + joy.y;
    const l = Math.hypot(mx, mz);
    if (l > 0.12) { if (l > 1) { mx /= l; mz /= l; } pl.tx = null; }
    else if (pl.tx !== null) {
      const dx = pl.tx - pl.x, dz = pl.tz - pl.z, d = Math.hypot(dx, dz);
      if (d > 0.2) { const s = Math.min(1, d / (SPD * dt + 1e-6)); mx = dx / d * s; mz = dz / d * s; } else { pl.tx = null; mx = mz = 0; }
    } else mx = mz = 0;
  }
  const sp = SPD * (u('sandal') ? 1.2 : 1);
  const ox = pl.x, oz = pl.z;
  pl.x += mx * sp * dt; pl.z += mz * sp * dt;
  collide(pl);
  const moved = Math.hypot(pl.x - ox, pl.z - oz);
  if (pl.tx !== null && (mx || mz) && moved < sp * dt * 0.15) pl.tx = null; /* nabrak, berhenti */
  pl.mv = moved > sp * dt * 0.2;
  if (pl.mv) {
    pl.a = Math.atan2(pl.x - ox, pl.z - oz);
    pl.ph += moved * 1.7;
    stepT -= dt;
    if (stepT <= 0) { stepT = 0.28 / (u('sandal') ? 1.2 : 1); SFX.step(); }
  }
  let best = null, bd = 1e9;
  const st = stations();
  for (const k in st) {
    const d = Math.hypot(st[k].x - pl.x, st[k].z - pl.z) / (st[k].r || 2.1);
    if (d < 1 && d < bd) { bd = d; best = k; }
  }
  if (best !== near) { near = best; if (near) SFX.click(); updateAct(); }
}

/* ----- Tombol aksi ----- */
function lacking(o) {
  const out = [];
  o.items.forEach(i => {
    const have = (S.carry[i.p.id] || 0) + (pk && pk.oid === o.id ? (pk.box[i.p.id] || 0) : 0);
    if (have < i.q) out.push((i.q - have) + '× ' + i.p.e + ' ' + i.p.n);
  });
  return out;
}
function hintTarget() {
  if (S.hand.length) return 'agen';
  if (S.walk && S.walk.st === 'wait') return 'kasir';
  if (S.outbox.length) return u('pickup') ? 'kurir' : 'outbox';
  if (S.orders.length) return lacking(S.orders[0]).length ? 'rak' : 'meja';
  return null;
}
function nextHint() {
  if (S.hand.length) return 'Paket di tangan. Jalan ke KANAN lewat jalan kampung sampai AGEN EKSPEDISI, lalu antri.';
  if (S.walk && S.walk.st === 'wait') return '🧍 ' + S.walk.name + ' nunggu di ETALASE depan kios, mau beli ' + PID[S.walk.pid].e + '. Layani sebelum dia pergi!';
  if (S.outbox.length) return u('pickup') ? 'Paket siap. Ke ZONA KURIR (di kanan kios), serahkan ke kurir.' : 'Paket siap. Ambil di RAK KIRIM (kanan dalam kios), lalu antar ke agen di kanan jauh.';
  if (S.chats.length && !S.orders.length) return 'Ada chat masuk. Buka HP 📱 dan balas pembeli, di mana pun kamu berada.';
  if (S.orders.length) {
    const l = lacking(S.orders[0]);
    if (l.length) return 'Pesanan ' + S.orders[0].name + ': ke RAK, ambil ' + l.join(', ') + '.';
    return 'Barang sudah lengkap. Ke MEJA PACKING, masukkan ke kotak, pilih kemasan, selesai.';
  }
  return S.day === 1 ? 'Hari pertama: tunggu chat pertama masuk sebentar, lalu buka HP lewat tombol 📱.' : 'Belum ada pesanan. Tunggu chat masuk, cek HP, atau ngobrol sama Pak Darto.';
}
function actLabel() {
  if (!near) return null;
  if (near === 'rak') return '🗄️ Ambil barang';
  if (near === 'meja') return '🧰 Packing' + (S.orders.length ? ' (' + S.orders.length + ')' : '');
  if (near === 'outbox') return '📦 Ambil paket (' + S.outbox.length + ')';
  if (near === 'kasir') return S.walk && S.walk.st === 'wait' ? '🧍 Layani ' + S.walk.name + ' ' + PID[S.walk.pid].e : '🏪 Etalase (sepi)';
  if (near === 'kucing') return '🐱 Elus kucing';
  if (near === 'bapak') return '👴 Ngobrol';
  if (near === 'kurir') return S.couriers.length ? '🛵 Serahkan ke ' + S.couriers[0].name + ' (' + S.outbox.length + ')' : '🛵 Belum ada kurir';
  if (near === 'agen') {
    if (S.t >= DAY * AGEN_CLOSE) return '🏤 Agen sudah tutup';
    if (S.agenWait > 0) return '⏳ Antri... ' + Math.ceil(S.agenWait) + ' dtk';
    return '🏤 Antri & serahkan (' + S.hand.length + ')';
  }
  return null;
}
function updateAct() {
  if (!S) return;
  const hp = $('#bHp');
  if (hp) { hp.textContent = '📱' + (S.chats.length ? S.chats.length : ''); hp.className = S.chats.length ? 'ping' : ''; }
  const b = $('#act'), l = actLabel();
  if (b) { b.disabled = !l; b.textContent = l || 'Dekati sesuatu'; }
  const s = $('#status');
  if (s) {
    const c = Object.keys(S.carry).filter(k => S.carry[k] > 0).map(k => S.carry[k] + '×' + PID[k].e).join(' ');
    s.innerHTML = '<div class="hintb">👉 ' + nextHint() + '</div>' +
      (S.ev ? '<span class="ev">' + EVT[S.ev].split(':')[0] + '</span>' : '') +
      '<span class="carry">🎒 ' + (c || 'kosong') + ' (' + carryTotal() + '/' + CARRY + ') · 📦 ' + S.hand.length + '/' + HAND + ' · rak kirim ' + S.outbox.length + '</span>';
  }
}
function doAct() {
  if (!near || S.phase !== 'jual' || padOpen || rakOpen || packOpen) return;
  SFX.click();
  if (near === 'rak') openRak();
  else if (near === 'meja') openPack();
  else if (near === 'outbox') takeOutbox();
  else if (near === 'kurir') serveCourier();
  else if (near === 'agen') startAgen();
  else if (near === 'kasir') serveWalk();
  else if (near === 'kucing') petCat();
  else if (near === 'bapak') talkBapak();
}
function takeOutbox() {
  if (!S.outbox.length) return toast('Belum ada paket siap kirim.');
  if (u('pickup')) return toast('Kurir jemput: serahkan lewat zona kurir di kanan kios.');
  const free = HAND - S.hand.length;
  if (free <= 0) return toast('Tanganmu penuh (maks ' + HAND + ' paket).');
  const n = Math.min(free, S.outbox.length);
  S.hand.push(...S.outbox.splice(0, n));
  SFX.pick();
  toast('📦 Ambil ' + n + ' paket. Antar ke agen di kanan jauh!');
  updateAct(); renderOrds();
}
function startAgen() {
  if (S.t >= DAY * AGEN_CLOSE) return toast('Agen sudah tutup. Paket telat besok.', 'bad');
  if (!S.hand.length) return toast('Kamu belum bawa paket.');
  if (S.agenWait > 0) return;
  S.agenMax = S.agenWait = S.queue * 1.3 + 1.2;
  toast('Antri di agen...');
  updateAct();
}
function deliver(p) {
  S.money += p.gain; S.sold++; S.totalSold = (S.totalSold || 0) + 1; rate(p.r, p.why);
  const d = S.sold % 4 * 0.18;
  fx((p.gain >= 0 ? '+' : '') + fmt(p.gain), p.gain >= 0 ? '#16a34a' : '#dc2626', null, d);
  if (p.r >= 4) fx('⭐', '#f59e0b', {x:S.pl.x + 0.8, y:3, z:S.pl.z}, d + 0.1);
  SFX.coin();
}
function serveCourier() {
  if (!S.couriers.length) return toast('Belum ada kurir yang datang.');
  if (!S.outbox.length) return toast('Belum ada paket siap kirim.');
  const c = S.couriers.shift(), n = S.outbox.length;
  S.outbox.splice(0).forEach(deliver);
  toast('🛵 ' + c.name + ' membawa ' + n + ' paket', 'good');
  SFX.moto();
  updateAct(); renderOrds(); hud();
}
/* pembeli langsung di etalase */
function serveWalk() {
  const w = S.walk;
  if (!w || w.st !== 'wait') return toast('Belum ada pembeli di etalase.');
  const p = PID[w.pid], pr = S.price[p.id];
  const has = (S.carry[p.id] || 0) > 0 || S.stock[p.id] > 0;
  if (!has) { w.st = 'leave'; w.t = 0; w.mood = 'sad'; S.lost++; toast('😞 ' + w.name + ' kecewa, ' + p.n + ' habis', 'bad'); return updateAct(); }
  if (Math.random() < clamp((pr / p.base - 1.1) * 1.4, 0, 0.6)) { w.st = 'leave'; w.t = 0; w.mood = 'sad'; S.lost++; toast('💸 ' + w.name + ': "Mahal amat, Kak!" lalu pergi', 'bad'); return updateAct(); }
  if (S.carry[p.id] > 0) S.carry[p.id]--; else S.stock[p.id]--;
  S.money += pr; S.walkSold++; spend(0.4);
  w.st = 'leave'; w.t = 0; w.mood = 'happy';
  toast('🧍 ' + w.name + ' beli ' + p.e + ' ' + p.n + ' +' + fmt(pr), 'good');
  fx('+' + fmt(pr), '#16a34a', {x:19.5, y:2.6, z:1.2});
  SFX.coin();
  updateAct(); hud();
}
function petCat() {
  if (S.t < S.catT) { SFX.meow(); return toast('🐱 Kucingnya lagi males dielus. Nanti lagi ya.'); }
  S.catT = S.t + 25 * DAY / 240;
  S.energy = clamp(S.energy + 4, 0, 100);
  const c = R3().catPos && R3().catPos();
  fx('💕', '#ec4899', c ? {x:c.x, y:1.2, z:c.z} : null);
  fx('⚡+4%', '#ca8a04', c ? {x:c.x + 0.6, y:1.6, z:c.z} : null, 0.2);
  SFX.meow();
  toast('🐱 Meong~ Energi +4%', 'good');
  if (R3().catPet) R3().catPet();
  hud();
}
function talkBapak() {
  const t = pick(TIPS);
  if (R3().say) R3().say('bapak', t);
  SFX.click();
}

/* ================= HP ================= */
function openPad() { if (!S || S.phase !== 'jual' || padOpen || rakOpen || packOpen) return; SFX.click(); padOpen = true; padTab = 'home'; renderPad(); }
function renderPad() {
  const m = $('#modal');
  m.hidden = false;
  const apps = [['chat','💬','Chat', S.chats.length], ['pesanan','📋','Pesanan', S.orders.length], ['stok','🛒','Kulakan'], ['harga','🏷️','Harga'], ['upgrade','🔧','Upgrade'], ['live','🔴','Live'], ['cerita','📖','Dina']];
  let body, title = '';
  if (padTab === 'home') {
    body = '<div class="apps">' + apps.map(a => '<button onclick="setPad(\'' + a[0] + '\')"><span class="ic">' + a[1] + (a[3] ? '<b>' + a[3] + '</b>' : '') + '</span>' + a[2] + '</button>').join('') + '</div>' +
      '<p class="mute" style="text-align:center">HP bisa dibuka di mana saja. Waktu tetap jalan, jadi jangan kelamaan.</p>';
  } else {
    title = apps.find(a => a[0] === padTab)[2];
    body = padTab === 'chat' ? chatsHTML() : padTab === 'pesanan' ? ordersHTML() : padTab === 'stok' ? bodyKulakan() : padTab === 'harga' ? bodyHarga() : padTab === 'upgrade' ? bodyUpgrade() : padTab === 'live' ? liveHTML() : bodyCerita();
  }
  m.innerHTML = '<div class="sheet"><div class="phone"><div class="pbar"><span>' + clockTxt() + '</span><span>Tokoku 📶 🔋</span></div>' +
    '<div class="ptitle">' + (padTab === 'home' ? '' : '<button class="back" onclick="setPad(\'home\')">‹ Home</button>') + '<b>' + title + '</b></div>' +
    '<div id="padBody" class="pbody">' + body + '</div></div>' +
    '<button class="big" onclick="closePad()">Simpan HP</button></div>';
}
function setPad(t) { padTab = t; SFX.click(); renderPad(); }
function closePad() { if (live) return toast('Selesaikan live dulu!'); closeModal(); updateAct(); }

const TYPE = {ready:'Kak Ready', tawar:'Tawar Terus', paket:'Paket Mana', retur:'Retur Tapi Pakai', grosir:'Reseller'};
function chatsHTML() {
  return S.chats.length ? S.chats.map(c =>
    '<div class="card"><div class="who">' + c.name + ' · ' + TYPE[c.type] + '</div>' +
    '<div class="msg">' + msg(c) + '</div>' +
    '<div class="pat"><i id="pat' + c.id + '" style="width:' + Math.max(0, c.pat) + '%"></i></div>' +
    '<div class="opts">' + choices(c).map((o, i) => '<button onclick="ch(' + c.id + ',' + i + ')">' + o.t + '</button>').join('') + '</div></div>'
  ).join('') : '<div class="empty">Belum ada chat masuk. Sabar ya...</div>';
}
function ordersHTML() {
  return (S.orders.length ? S.orders.map(o =>
    '<div class="prow"><div class="n"><b>' + o.name + '</b><br>' + itemsTxt(o.items) + '<br><small>' + fmt(o.price) + '</small></div></div>').join('')
    : '<div class="empty">Belum ada pesanan. Balas chat pembeli dulu.</div>') +
    '<p class="mute">Ambil barangnya di rak, lalu bawa ke meja packing.</p>';
}
function renderOrds() {
  const el = $('#ords');
  if (!el) return;
  $('#ordsN').textContent = S.orders.length;
  el.innerHTML = '<div class="mute" style="margin:0 0 6px">Ambil di rak, packing di meja</div>' +
    (S.orders.length ? S.orders.map(o => '<div class="ord"><b>' + o.name + '</b>: ' + itemsTxt(o.items) + ' · ' + fmt(o.price) + '</div>').join('') : '<div class="ord">Belum ada. Buka HP untuk cek chat pembeli.</div>');
  updateAct();
}
function bars() {
  S.chats.forEach(c => {
    const el = $('#pat' + c.id);
    if (el) {
      el.style.width = Math.max(0, c.pat) + '%';
      el.style.background = c.pat < 30 ? 'var(--bad)' : c.pat < 60 ? '#f59e0b' : 'var(--good)';
    }
  });
}

/* ================= Pembeli ================= */
function pickType() {
  const ratio = UP().reduce((a, p) => a + S.price[p.id] / p.base, 0) / UP().length;
  const w = {ready:0.5, tawar:S.day >= 2 ? 0.27 + clamp(ratio - 1, 0, 0.5) + (S.ev === 'kembar' ? 0.15 : 0) : 0, paket:S.day >= 3 ? 0.12 : 0, grosir:(lvl() >= 2 || S.day >= 5) ? 0.1 : 0};
  const tot = Object.values(w).reduce((a, b) => a + b, 0);
  let r = Math.random() * tot;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'ready';
}
function pickProduct() {
  const pl = UP(), w = pl.map(p => Math.pow(p.base / S.price[p.id], 2) * (S.stock[p.id] > 0 ? 1 : 0.5));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pl.length; i++) { r -= w[i]; if (r <= 0) return pl[i]; }
  return pl[0];
}
function genItems(type) {
  if (type === 'grosir') return [{p:pickProduct(), q:5}];
  const items = [{p:pickProduct(), q:Math.random() < 0.25 ? 2 : 1}];
  if (Math.random() < 0.2) {
    const p2 = pickProduct();
    if (p2.id !== items[0].p.id) items.push({p:p2, q:1});
  }
  return items;
}
function spawn(type, forced) {
  type = type || pickType();
  const items = forced || (type === 'paket' ? [] : type === 'retur' ? [{p:pickProduct(), q:1}] : genItems(type));
  S.chats.push({id:S.nid++, type, items, name:pick(NAMES), pat:100, rate:100 / (type === 'retur' ? 60 : 50)});
  if (S.phase === 'jual') { SFX.ding(); fx('💬', '#2563eb', plPos(3.1)); }
}
function stockLine(c) { return c.items.map(i => i.p.e + ' rak ' + S.stock[i.p.id]).join(', '); }
function msg(c) {
  const it = itemsTxt(c.items);
  if (c.type === 'ready') return 'Kak, ' + it + ' ready?<br><small>(' + stockLine(c) + ')</small>';
  if (c.type === 'tawar') return 'Kak, ' + it + ' totalnya ' + fmt(priceOf(c.items)) + '. Bisa kurang? Aku langganan nih<br><small>(' + stockLine(c) + ')</small>';
  if (c.type === 'grosir') return 'Kak, mau ambil ' + it + ' buat dijual lagi. Harga reseller berapa?<br><small>(' + stockLine(c) + ')</small>';
  if (c.type === 'paket') return 'Kak paketku mana?? Udah 2 hari belum sampai!';
  return 'Kak aku mau retur, ' + c.items[0].p.n + '-nya udah dipakai tapi nggak cocok 📸';
}
function makeOrder(c, disc, items) {
  items = items || c.items;
  const price = Math.max(1, Math.round(priceOf(items) - disc));
  S.orders.push({id:S.nid++, name:c.name, items:items.map(i => ({p:i.p, q:i.q})), price});
  toast('🛒 ' + c.name + ' checkout ' + itemsTxt(items));
  SFX.coin();
  if (worldOn) fx('🛒 +1 pesanan', '#f97316');
}
function lose(c, why) { S.lost++; toast(c.name + ' ' + why); }
function stockOK(items) { return items.every(i => S.stock[i.p.id] >= i.q); }

function choices(c) {
  const tot = priceOf(c.items);
  if (c.type === 'ready') return [
    {t:'Ready kak, silakan checkout 🙏 (cepat)', f:() => makeOrder(c, 0)},
    {t:'Cek stok dulu ya kak (aman, tapi pembeli bisa nggak sabar)', f:() => {
      if (Math.random() < 0.2) return lose(c, 'nggak sabar nunggu dan pergi');
      if (stockOK(c.items)) return makeOrder(c, 0);
      const ad = c.items.map(i => ({p:i.p, q:Math.min(i.q, S.stock[i.p.id])})).filter(i => i.q > 0);
      if (ad.length && Math.random() < 0.7) { makeOrder(c, 0, ad); toast('Stok kurang, ' + c.name + ' ambil yang ada'); }
      else lose(c, 'batal karena stok kurang');
    }},
    {t:'Maaf kak, lagi kosong', f:() => lose(c, 'cari toko lain')}
  ];
  if (c.type === 'tawar') {
    const d1 = Math.max(1, Math.round(tot * 0.04)), d2 = Math.max(2, Math.round(tot * 0.12));
    return [
      {t:'Kasih voucher ' + fmt(d1), f:() => Math.random() < 0.7 ? makeOrder(c, d1) : lose(c, 'masih nawar ke toko sebelah')},
      {t:'Boleh, potong ' + fmt(d2) + ' deh', f:() => makeOrder(c, d2)},
      {t:'Maaf kak harga pas 🙏', f:() => Math.random() < 0.4 ? makeOrder(c, 0) : lose(c, 'pergi karena harga')}
    ];
  }
  if (c.type === 'grosir') return [
    {t:'Harga reseller -10%', f:() => Math.random() < 0.7 ? makeOrder(c, tot * 0.1) : lose(c, 'minta lebih murah, nggak jadi')},
    {t:'Hemat -20% deh kak', f:() => makeOrder(c, tot * 0.2)},
    {t:'Harga normal ya kak', f:() => Math.random() < 0.2 ? makeOrder(c, 0) : lose(c, 'cari supplier lain')}
  ];
  if (c.type === 'paket') return [
    {t:'Cek resi, kirim update + minta maaf', f:() => rate(5, c.name + ' tenang setelah dikasih update')},
    {t:'Itu salah kurirnya kak', f:() => rate(3, c.name + ' kurang puas')},
    {t:'(abaikan)', f:() => rate(1, c.name + ' kesal dan kasih bintang 1')}
  ];
  return [
    {t:u('cctv') ? 'Tunjukkan rekaman CCTV, tolak sopan' : 'Periksa foto, tolak dengan sopan',
     f:() => Math.random() < (u('cctv') ? 0.9 : 0.55) ? rate(4, c.name + ' protes tapi nerima') : rate(2, c.name + ' kecewa')},
    {t:'Terima retur', f:() => { S.money -= c.items[0].p.base * 0.5; rate(5, c.name + ' puas, tapi untung berkurang'); }},
    {t:'Balas ketus', f:() => rate(1, c.name + ' lapor ke platform')}
  ];
}
function ch(id, i) {
  const c = S.chats.find(x => x.id === id);
  if (!c) return;
  S.chats = S.chats.filter(x => x !== c);
  spend(0.6);
  choices(c)[i].f();
  hud();
  renderPad(); renderOrds();
}

/* ================= Loop waktu ================= */
function tick() {
  if (S.phase !== 'jual') return;
  if (rakOpen || packOpen) return; /* waktu berhenti saat di rak atau meja packing */
  const dt = 0.1;
  S.t += dt;
  spend(12 * dt / DAY);
  let changed = false;
  const slow = (u('wifi') ? 0.75 : 1) * (S.energy < 20 ? 1.3 : 1);
  S.chats.forEach(c => c.pat -= c.rate * slow * dt);
  S.chats.filter(c => c.pat <= 0).forEach(c => {
    S.chats = S.chats.filter(x => x !== c);
    if (c.type === 'paket') rate(1, c.name + ': paket nggak dibalas');
    else if (c.type === 'retur') rate(1, c.name + ': komplain nggak dibalas');
    else lose(c, 'pergi (telat dibalas)');
    changed = true;
  });
  const dv = S.deliv.filter(d => d.when === 'siang' && d.day === S.day && S.t >= DAY * 0.4);
  if (dv.length) {
    dv.forEach(d => S.stock[d.pid] += d.q);
    S.deliv = S.deliv.filter(d => !dv.includes(d));
    toast('⚡ Stok kilat sudah sampai di rak!', 'good');
    changed = true;
  }
  S.spawnT -= dt;
  if (S.spawnT <= 0) {
    if (S.chats.length >= MAXCHAT) S.spawnT = 2;
    else {
      if (S.first) { S.first = false; spawn('ready', [{p:PID.kaos, q:1}]); }
      else spawn();
      const m = (u('ring') ? 0.8 : 1) * (S.ev === 'hujan' ? 0.8 : 1) * (S.ev === 'kembar' ? 0.6 : 1);
      const early = S.day <= 2 ? 1.35 : 1;
      S.spawnT = (17 + Math.random() * 7) * m * early * (DAY / 240) * clamp(1 - (avg() - 3.5) * 0.12, 0.75, 1.2);
      changed = true;
    }
  }
  if (!S.re && S.t >= S.returAt) { S.re = true; spawn('retur'); changed = true; }
  /* pembeli langsung di etalase (mulai hari 2) */
  if (S.day >= 2) {
    const w = S.walk;
    if (!w) {
      S.walkT -= dt;
      if (S.walkT <= 0 && S.t < DAY * 0.92) {
        S.walk = {pid:pickProduct().id, name:pick(NAMES), st:'come', t:0, pat:30, patMax:30, side:Math.random() < 0.5 ? -1 : 1, look:Math.floor(Math.random() * 4)};
      }
    } else {
      w.t += dt;
      if (w.st === 'come' && w.t >= 3.2) { w.st = 'wait'; w.t = 0; toast('🧍 ' + w.name + ' mampir ke etalase, mau beli ' + PID[w.pid].e); SFX.ding(); changed = true; }
      else if (w.st === 'wait') {
        w.pat -= dt * slow;
        if (w.pat <= 0) { w.st = 'leave'; w.t = 0; w.mood = 'sad'; S.lost++; toast('🧍 ' + w.name + ' pergi, kelamaan nunggu di etalase', 'bad'); changed = true; }
      } else if (w.st === 'leave' && w.t >= 4) { S.walk = null; S.walkT = (28 + Math.random() * 24) * DAY / 240; changed = true; }
    }
  }
  /* kurir antri */
  if (u('pickup')) {
    while (S.ci < S.csched.length && S.t >= S.csched[S.ci]) {
      S.ci++;
      if (S.couriers.length < 3) { S.couriers.push({id:S.nid++, name:pick(COUR), wait:45}); toast('🛵 Kurir datang dan menunggu di depan kios'); SFX.moto(); }
    }
    if (S.couriers.length) {
      S.couriers[0].wait -= dt;
      if (S.couriers[0].wait <= 0) { const c = S.couriers.shift(); toast('🛵 ' + c.name + ' pergi karena kelamaan nunggu', 'bad'); changed = true; }
    }
  }
  /* antrean agen */
  S.queueT -= dt;
  if (S.queueT <= 0) {
    S.queueT = 12 + Math.random() * 6;
    const mx = S.ev === 'kurir' ? 6 : 4;
    S.queue = clamp(S.queue + (Math.random() < 0.5 ? -1 : 1), 0, mx);
  }
  if (S.agenWait > 0) {
    if (near === 'agen') {
      S.agenWait -= dt;
      if (S.agenWait <= 0) {
        S.agenWait = 0;
        const n = S.hand.length;
        S.hand.splice(0).forEach(deliver);
        toast('🏤 ' + n + ' paket diserahkan ke agen', 'good');
        renderOrds();
      }
      updateAct();
    } else { S.agenWait = 0; toast('Kamu pergi dari antrean.', 'bad'); updateAct(); }
  }
  if (!S.agenWarned && S.t >= DAY * (AGEN_CLOSE - 0.1)) { S.agenWarned = true; toast('⏰ Agen tutup sebentar lagi!', 'bad'); }
  if (S.t >= DAY) { endDay(); return; }
  if (padOpen && !live) { if (changed) renderPad(); else if (padTab === 'chat') bars(); }
  if (changed) renderOrds();
  hud();
}

/* ================= Rak ================= */
function openRak() { rakOpen = true; renderRak(); }
function renderRak() {
  const m = $('#modal');
  m.hidden = false;
  m.innerHTML = '<div class="sheet"><h3>🗄️ Rak barang</h3><p class="mute">Tap untuk ambil barang (maks ' + CARRY + ' sekaligus). Waktu berhenti selama kamu di sini.</p>' +
    '<div class="grid">' + UP().map(p => {
      const c = S.carry[p.id] || 0;
      return '<div class="tile ' + (c ? 'on' : '') + '"><button class="tbtn" ' + (S.stock[p.id] <= 0 || carryTotal() >= CARRY ? 'disabled' : '') + ' onclick="takeItem(\'' + p.id + '\')">' +
        '<span style="font-size:24px">' + p.e + '</span><br>' + p.n + '<br><small>rak: ' + S.stock[p.id] + '</small>' +
        (c ? '<span class="badge">×' + c + '</span>' : '') + '</button>' +
        (c ? '<button class="minus" onclick="putItem(\'' + p.id + '\')">−</button>' : '') + '</div>';
    }).join('') + '</div>' +
    '<div class="hint" style="margin-top:14px">Dibawa: ' + carryTotal() + '/' + CARRY + '</div>' +
    '<div>' + (S.orders.length ? S.orders.map(o => '<div class="ord"><b>' + o.name + '</b>: ' + itemsTxt(o.items) + '</div>').join('') : '<div class="hint">Belum ada pesanan.</div>') + '</div>' +
    '<button class="big" onclick="closeRak()">Selesai</button></div>';
}
function takeItem(id) { if (S.stock[id] <= 0 || carryTotal() >= CARRY) return; S.stock[id]--; S.carry[id] = (S.carry[id] || 0) + 1; SFX.pick(); renderRak(); }
function putItem(id) { if (!S.carry[id]) return; S.carry[id]--; S.stock[id]++; SFX.click(); renderRak(); }
function closeRak() { closeModal(); updateAct(); }

/* ================= Packing ================= */
const needRank = o => Math.max(...o.items.map(i => PK[i.p.pk].r));
const needLab = () => u('printer') ? 0 : (S.ev === 'listrik' ? 5 : 3);
const pkCost = k => Math.round(PK[k].c * (u('lakban') ? 0.6 : 1) * 10) / 10;

function openPack() { packOpen = true; pk = {oid:null, box:{}, pk:null, lab:0}; renderPack(); }
function renderPack() {
  const m = $('#modal');
  m.hidden = false;
  if (!pk.oid) {
    m.innerHTML = '<div class="sheet"><h3>🧰 Meja packing</h3><p class="mute">Pilih pesanan yang mau dipacking.</p>' +
      (S.orders.length ? S.orders.map(o =>
        '<div class="prow"><div class="n"><b>' + o.name + '</b><br>' + itemsTxt(o.items) + '<br><small>' + fmt(o.price) + '</small></div><button onclick="pickOrder(' + o.id + ')">Pilih</button></div>').join('')
        : '<div class="empty">Belum ada pesanan. Buka HP untuk balas chat.</div>') +
      '<div class="row"><button class="ghost" onclick="closePack()">Tutup</button></div></div>';
    return;
  }
  const o = S.orders.find(x => x.id === pk.oid);
  if (!o) { pk.oid = null; return renderPack(); }
  const need = needRank(o), nl = needLab();
  const boxTotal = Object.values(pk.box).reduce((a, b) => a + b, 0);
  const carried = Object.keys(S.carry).filter(k => S.carry[k] > 0);
  m.innerHTML =
    '<div class="sheet"><h3>🧰 Pesanan ' + o.name + '</h3>' +
    '<p><b>' + itemsTxt(o.items) + '</b> · ' + fmt(o.price) + '</p>' +
    '<p class="mute">1. Masukkan barang yang kamu bawa ke kotak</p>' +
    (lacking(o).length ? '<div class="banner">🗄️ Belum lengkap. Tutup, jalan ke rak, ambil: <b>' + lacking(o).join(', ') + '</b></div>' : '') +
    (carried.length ? '<div class="grid">' + carried.map(id =>
      '<div class="tile"><button class="tbtn" onclick="toBox(\'' + id + '\')"><span style="font-size:24px">' + PID[id].e + '</span><br>' + PID[id].n + '<br><small>dibawa ×' + S.carry[id] + '</small></button></div>').join('') + '</div>'
      : '<div class="hint">Kamu nggak bawa barang. Ambil dulu dari rak.</div>') +
    '<p class="mute" style="margin-top:12px">Isi kotak:</p>' +
    (boxTotal ? '<div class="grid">' + Object.keys(pk.box).filter(k => pk.box[k] > 0).map(id =>
      '<div class="tile on"><button class="tbtn" onclick="fromBox(\'' + id + '\')"><span style="font-size:24px">' + PID[id].e + '</span><br>' + PID[id].n + '<br><small>tap untuk keluarkan</small><span class="badge">×' + pk.box[id] + '</span></button></div>').join('') + '</div>'
      : '<div class="hint">Kotak masih kosong.</div>') +
    '<p class="mute" style="margin-top:12px">2. Pilih kemasan</p>' +
    '<div class="grid3">' + Object.keys(PK).map(k =>
      '<button class="' + (pk.pk === k ? 'on' : '') + (u('meja') && PK[k].r === need ? ' rec' : '') + '" onclick="choosePk(\'' + k + '\')">' +
      PK[k].n + '<br><small>' + fmt(pkCost(k)) + '</small></button>').join('') + '</div>' +
    '<div class="hint">Pecah belah (gelas, serum) butuh bubble wrap. Tas butuh kardus. Barang ringan cukup plastik.' + (u('meja') ? ' Garis hijau = kemasan yang pas.' : '') + '</div>' +
    '<p class="mute">3. Resi</p>' +
    (nl === 0 ? '<div class="banner">🖨️ Resi tercetak otomatis ✔</div>'
      : '<button class="act" ' + (pk.lab >= nl ? 'disabled' : '') + ' onclick="tapLabel()">' + (pk.lab >= nl ? '✔ Resi selesai' : '✍️ Tulis resi manual (' + pk.lab + '/' + nl + ')') + '</button>') +
    '<div class="row"><button class="ghost" onclick="closePack()">Tutup</button>' +
    '<button class="ghost" onclick="cancelOrder()">Batalkan</button>' +
    '<button class="go" ' + (boxTotal && pk.pk && pk.lab >= nl ? '' : 'disabled') + ' onclick="finishPack()">Selesai</button></div>' +
    (boxTotal && pk.pk && pk.lab >= nl ? '' : '<div class="hint">Tombol Selesai aktif kalau kotak berisi barang, kemasan sudah dipilih, dan resi selesai.</div>') + '</div>';
}
function pickOrder(id) { pk.oid = id; pk.box = {}; pk.pk = null; pk.lab = 0; SFX.click(); renderPack(); }
function toBox(id) { if (!S.carry[id]) return; S.carry[id]--; pk.box[id] = (pk.box[id] || 0) + 1; SFX.pick(); renderPack(); }
function fromBox(id) { if (!pk.box[id]) return; pk.box[id]--; S.carry[id] = (S.carry[id] || 0) + 1; SFX.click(); renderPack(); }
function choosePk(k) { pk.pk = k; SFX.click(); renderPack(); }
function tapLabel() { pk.lab++; SFX.step(); renderPack(); }
function returnBox() { Object.keys(pk.box).forEach(id => { S.carry[id] = (S.carry[id] || 0) + (pk.box[id] || 0); }); pk.box = {}; }
function closePack() { if (pk) returnBox(); closeModal(); updateAct(); }
function cancelOrder() {
  const o = S.orders.find(x => x.id === pk.oid);
  returnBox();
  closeModal();
  if (o) { S.orders = S.orders.filter(x => x !== o); rate(2, o.name + ' pesanannya dibatalkan'); }
  renderOrds();
}

function finishPack() {
  const o = S.orders.find(x => x.id === pk.oid);
  if (!o || !pk.pk || pk.lab < needLab()) return;
  const total = Object.values(pk.box).reduce((a, b) => a + b, 0);
  if (!total) return;
  let missing = false, wrong = false, extraCost = 0;
  o.items.forEach(i => { if ((pk.box[i.p.id] || 0) < i.q) missing = true; });
  Object.keys(pk.box).forEach(id => {
    const got = pk.box[id], want = o.items.find(i => i.p.id === id);
    if (!got) return;
    if (!want) { wrong = true; extraCost += got * PID[id].cost; }
    else if (got > want.q) extraCost += (got - want.q) * PID[id].cost;
  });
  const pc = pkCost(pk.pk), cr = PK[pk.pk].r, need = needRank(o);
  let r = 5, why = 'Paket rapi, mantap!', gain = o.price * 0.95 - pc - extraCost;
  if (missing && wrong) { r = 1; why = 'Barang yang datang salah!'; gain = -pc - extraCost; }
  else if (missing) { r = 2; why = 'Barang kurang di dalam paket'; gain = -pc - extraCost; }
  else if (cr < need) {
    if (need === 2) {
      if (Math.random() < 0.6) { r = 2; why = 'Barang pecah di jalan'; gain = -pc - extraCost; }
      else { r = 4; why = 'Selamat sampai, untung nggak pecah'; }
    } else { r = 3; why = 'Kemasan tipis, barang penyok'; }
  } else if (extraCost) { why = 'Paket rapi, tapi ada barang kelebihan kirim'; }
  S.orders = S.orders.filter(x => x !== o);
  S.outbox.push({id:S.nid++, name:o.name, gain, r, why});
  pk.box = {};
  spend(1.5);
  closeModal();
  SFX.tape();
  toast('📦 Paket ' + o.name + ' siap di rak kirim');
  fx('📦 siap!', '#16a34a');
  renderOrds(); hud();
}

/* ================= Live TikTok ================= */
function liveHTML() {
  if (live) return '<div class="lv"><span id="lvTime"></span><span id="lvCombo"></span><span id="lvEarn"></span></div>' +
    '<div class="cust" id="lvCust"><div class="want" id="lvWant"></div><div class="pat" style="margin:8px 0 0"><i id="lvPat"></i></div></div>' +
    '<div class="lgrid">' + UP().map(p => '<button onclick="liveTap(\'' + p.id + '\')">' + p.e + '</button>').join('') + '</div>' +
    '<p class="mute">Ambil persis pesanan penonton sebelum sabarnya habis. Salah tap memutus combo. 3 beruntun ×1.1, 6 beruntun ×1.2. Chat di toko tetap jalan!</p>';
  return '<div class="card"><div class="msg"><b>🔴 Live TikTok Tokoku</b><br>Jualan live selama ' + LIVE + ' detik. Penghasilan dari penonton, tanpa mengurangi stok rak. Energi −15%, sekali per hari.</div>' +
    '<button class="act" ' + (S.energy < 15 || S.liveUsed ? 'disabled' : '') + ' onclick="startLive()">' +
    (S.liveUsed ? 'Sudah live hari ini' : S.energy < 15 ? 'Energi kurang' : 'Mulai live sekarang') + '</button></div>' +
    '<p class="mute">Peringatan: chat pembeli di toko tetap berjalan saat kamu live, dan kamu nggak bisa membalas sampai selesai.</p>';
}
function startLive() {
  if (S.energy < 15 || S.liveUsed) return;
  S.energy -= 15; S.liveUsed = true;
  live = {t:0, combo:0, best:0, earn:0, served:0, cust:null};
  newCust();
  renderPad();
  liveRender();
  clearInterval(liveTimer);
  liveTimer = setInterval(liveTick, 100);
}
function newCust() {
  const n = 1 + Math.floor(Math.random() * 3), need = {};
  for (let i = 0; i < n; i++) { const p = pick(UP()); if ((need[p.id] || 0) < 2) need[p.id] = (need[p.id] || 0) + 1; }
  const pm = Math.max(4, 7 - live.served * 0.1);
  live.cust = {need, got:{}, pat:pm, patMax:pm};
}
function liveRender() {
  if (!live || !$('#lvTime')) return;
  const c = live.cust, mult = live.combo >= 6 ? 1.2 : live.combo >= 3 ? 1.1 : 1;
  $('#lvTime').textContent = '⏱ ' + Math.max(0, Math.ceil(LIVE - live.t)) + 's';
  $('#lvCombo').textContent = 'Combo ' + live.combo + ' (×' + mult + ')';
  $('#lvEarn').textContent = fmt(live.earn);
  const parts = [];
  P.forEach(p => { const n = c.need[p.id] || 0; for (let i = 0; i < n; i++) parts.push(i < (c.got[p.id] || 0) ? '✅' : p.e); });
  $('#lvWant').textContent = parts.join(' ');
  $('#lvPat').style.width = Math.max(0, c.pat / c.patMax * 100) + '%';
}
function liveTick() {
  if (!live) return;
  live.t += 0.1;
  live.cust.pat -= 0.1;
  if (live.cust.pat <= 0) { live.combo = 0; newCust(); }
  if (live.t >= LIVE) return endLive();
  liveRender();
}
function liveTap(id) {
  if (!live) return;
  const c = live.cust;
  if ((c.got[id] || 0) < (c.need[id] || 0)) {
    c.got[id] = (c.got[id] || 0) + 1;
    SFX.pick();
    if (P.every(p => (c.got[p.id] || 0) >= (c.need[p.id] || 0))) {
      const mult = live.combo >= 6 ? 1.2 : live.combo >= 3 ? 1.1 : 1;
      let profit = 0;
      P.forEach(p => profit += (c.need[p.id] || 0) * (S.price[p.id] - p.cost));
      live.earn += Math.round(profit * 0.3 * mult * 10) / 10 + (live.combo >= 5 ? c.pat * 0.1 : 0);
      live.combo++; live.served++;
      live.best = Math.max(live.best, live.combo);
      SFX.coin();
      newCust();
    }
  } else {
    live.combo = 0;
    SFX.bad();
    const el = $('#lvCust');
    if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  }
  liveRender();
}
function endLive() {
  clearInterval(liveTimer);
  if (!live) return;
  S.money += live.earn;
  toast('🔴 Live selesai: ' + live.served + ' penonton beli, +' + fmt(live.earn) + ' (combo terbaik ' + live.best + ')', 'good');
  live = null;
  hud();
  if (padOpen) renderPad();
}

/* ================= Akhir hari dan malam ================= */
function endDay() {
  clearInterval(timer);
  if (live) endLive();
  closeModal();
  stopWorld();
  Object.keys(S.carry).forEach(id => { S.stock[id] += S.carry[id]; });
  S.carry = {};
  S.orders.forEach(o => rate(2, o.name + ': pesanan telat dikirim'));
  const undelivered = S.outbox.length + S.hand.length;
  for (let i = 0; i < undelivered; i++) rate(2, 'Paket telat sampai ke ekspedisi');
  S.lost += S.chats.length;
  S.orders = []; S.chats = []; S.outbox = []; S.hand = []; S.couriers = []; S.walk = null;
  showNight();
}
function showNight() {
  S.phase = 'malam';
  if (!S.nightUsed || S.nightUsed.day !== S.day) S.nightUsed = {day:S.day, eat:false};
  hud();
  const e = Math.round(S.energy);
  const eat = u('kopi') ? 40 : 30;
  panel(
    '<h2>🌙 Malam hari ' + S.day + '</h2>' +
    '<div class="lv"><span>Energi</span><span>' + e + '%</span></div><div class="eb"><i style="width:' + e + '%"></i></div>' +
    '<p class="mute">Energi yang tersisa terbawa ke besok (ditambah pemulihan tidur). Pakai dengan bijak.</p>' +
    '<div class="opts">' +
    '<button ' + (S.energy < 10 ? 'disabled' : '') + ' onclick="doJob()">🛠️ Kerja sampingan <small>(−10% energi, +Rp35–50rb)</small></button>' +
    '<button ' + (S.nightUsed.eat ? 'disabled' : '') + ' onclick="eatCoffee()">☕ Makan dan ngopi <small>(+' + eat + '% energi, sekali per hari)</small></button></div>' +
    '<button class="big" onclick="showSummary()">Tidur dan lihat ringkasan 😴</button>', {f:0.96, view:'night'});
}
function doJob() {
  if (S.energy < 10) return;
  S.energy -= 10;
  const g = 35 + Math.floor(Math.random() * 16);
  S.money += g;
  toast('🛠️ Kerja sampingan +' + fmt(g), 'good');
  showNight();
}
function eatCoffee() {
  if (S.nightUsed.eat) return;
  S.nightUsed.eat = true;
  S.energy = clamp(S.energy + (u('kopi') ? 40 : 30), 0, 100);
  SFX.good();
  showNight();
}

function showSummary() {
  SFX.click();
  S.phase = 'ringkas';
  S.money -= LIVING;
  let rentPaid = 0;
  if (wd() === 6) { rentPaid = rent(); S.money -= rentPaid; }
  const net = S.money - S.moneyStart + rentPaid;
  S.neg = net < 0 ? S.neg + 1 : 0;
  hud();
  const a = S.today.length ? (S.today.reduce((x, y) => x + y, 0) / S.today.length).toFixed(1) : '-';
  let note = '';
  if (S.day >= S.chDue) {
    if (!S.chPen) {
      S.chPen = true; S.chDue += 3; S.chAmt = Math.round(S.chAmt * 1.1);
      note = '<div class="banner">⏰ Kamu belum kirim uang ke Dina. Tenggat mundur 3 hari dan biayanya naik 10% jadi ' + fmt(S.chAmt) + '.</div>';
    } else return finishGame('gagal');
  }
  if (S.money < 0 || S.neg >= 3) return finishGame('bangkrut');
  panel(
    '<h2>🌙 Ringkasan hari ' + S.day + ' (' + WD[wd()] + ')</h2>' + note +
    '<div class="sum"><span>Paket terkirim</span><b>' + S.sold + '</b>' +
    '<span>Pembeli langsung di etalase</span><b>' + (S.walkSold || 0) + '</b>' +
    '<span>Pembeli hilang</span><b>' + S.lost + '</b>' +
    '<span>Rating hari ini</span><b>★ ' + a + '</b>' +
    '<span>Rating toko</span><b>★ ' + avg().toFixed(1) + '</b>' +
    '<span>Biaya hidup harian</span><b>-' + fmt(LIVING) + '</b>' +
    (rentPaid ? '<span>Sewa kos (Minggu malam)</span><b>-' + fmt(rentPaid) + '</b>' : '') +
    '<span>Hasil bersih hari ini</span><b style="color:' + (net >= 0 ? 'var(--good)' : 'var(--bad)') + '">' + (net >= 0 ? '+' : '') + fmt(net) + '</b>' +
    '<span>Hari rugi berturut-turut</span><b>' + S.neg + '/3</b>' +
    '<span>Saldo</span><b>' + fmt(S.money) + '</b></div>' +
    '<button class="big" onclick="nextDay()">Hari berikutnya ☀️</button>', {f:0.99, view:'night'});
}
function nextDay() {
  S.day++;
  S.energy = clamp(S.energy + 60, 0, 100);
  S.rush = false;
  showHub();
}
function showEnd(kind) {
  clearInterval(timer);
  stopWorld();
  closeModal();
  let title, text;
  if (kind === 'menang') { title = '🏆 Juragan!'; text = 'Kamu mengirim DP ruko di hari ke-' + S.day + '. Tokomu sekarang punya alamat sendiri dan Dina bisa fokus kuliah. Saldo ' + fmt(S.money) + ', rating ★ ' + avg().toFixed(1) + '.'; SFX.win(); }
  else if (kind === 'bangkrut') { title = '💸 Bangkrut'; text = 'Uangmu habis atau kamu rugi 3 hari berturut-turut. Coba atur harga lebih pintar, kulakan secukupnya, dan jangan lupa istirahat.'; }
  else { title = '📉 Dina terpaksa cuti kuliah'; text = 'Kamu telat dua kali mengirim biaya untuk "' + CH[S.ch].n + '". Coba sisihkan uang lebih awal dan jangan ragu pakai kerja sampingan.'; }
  panel('<h1>' + title + '</h1><p>' + text + '</p><button class="big" onclick="begin()">Main lagi</button><button class="big alt" onclick="showStart()">Ke menu awal</button>', {f:kind === 'menang' ? 0.72 : 0.95, view:'start'});
}

/* dipanggil world3d.js setelah dunia siap */
function boot() {
  const b = $('#boot');
  if (b) { b.classList.add('off'); setTimeout(() => b.remove(), 600); }
  showStart();
}
