/* Olshop Simulator 3D v0.8: "RapiRapi Home".
   Kamu admin sekaligus pemilik toko online perlengkapan rumah. Mulai dari barang rumah tangga kecil,
   lama-lama jual furnitur & elektronik, plus jasa: proteksi (asuransi), jasa rakit, instalasi, cicilan.
   Alur: chat → pesanan (Perlu dikemas) → ambil di rak/gudang → packing + resi (Siap kirim)
   → agen / kurir pickup / truk kargo (Dikirim) → sampai (→ jadwal rakit/instal) → Selesai → dana cair.
   Biaya & pajak mengikuti kondisi marketplace Indonesia 2026 (disederhanakan). Uang internal = ribu rupiah. */
const $ = s => document.querySelector(s);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (a, b) => a + Math.random() * (b - a);
const rp = n => (n < 0 ? '−' : '') + 'Rp' + Math.round(Math.abs(n) * 1000).toLocaleString('id-ID');
const fmt = rp;
const STORE = 'RapiRapi Home';
const NAMES = ['Rina','Budi','Sari','Dimas','Putri','Joko','Ayu','Fajar','Nisa','Eko','Tika','Rizky','Wulan','Agus','Lestari','Bayu','Indah','Hendra'];

/* ---------- katalog: mulai kecil, lama-lama furnitur & elektronik ---------- */
const P = [
  {id:'lampu', n:'Lampu LED 12W', e:'💡', cost:14, base:29, pk:'bubble', lv:0, cat:'Rumah tangga', size:'kecil', pop:1},
  {id:'gantungan', n:'Gantungan baju isi 10', e:'🧥', cost:11, base:25, pk:'plastik', lv:0, cat:'Rumah tangga', size:'kecil', pop:1},
  {id:'wadah', n:'Kotak penyimpanan 20L', e:'🧺', cost:32, base:59, pk:'kardus', lv:0, cat:'Rumah tangga', size:'kecil', pop:0.8},
  {id:'raksusun', n:'Rak susun 4 tingkat', e:'🗄️', cost:78, base:149, pk:'kardus', lv:1, cat:'Furnitur', size:'sedang', pop:0.7, rakit:30},
  {id:'kursilipat', n:'Kursi lipat', e:'🪑', cost:62, base:119, pk:'kardus', lv:1, cat:'Furnitur', size:'sedang', pop:0.7},
  {id:'mejalipat', n:'Meja lipat', e:'💻', cost:48, base:95, pk:'kardus', lv:1, cat:'Furnitur', size:'sedang', pop:0.7, rakit:20},
  {id:'kipas', n:'Kipas angin berdiri', e:'🌀', cost:145, base:259, pk:'bubble', lv:2, cat:'Elektronik', size:'sedang', pop:0.6, rakit:25},
  {id:'ricecooker', n:'Rice cooker 1,8L', e:'🍚', cost:185, base:329, pk:'bubble', lv:2, cat:'Elektronik', size:'sedang', pop:0.6},
  {id:'setrika', n:'Setrika listrik', e:'♨️', cost:95, base:179, pk:'bubble', lv:2, cat:'Elektronik', size:'kecil', pop:0.6},
  {id:'lemari', n:'Lemari pakaian 2 pintu', e:'🚪', cost:680, base:1249, pk:'kardus', lv:3, cat:'Furnitur', size:'besar', pop:0.35, rakit:120},
  {id:'mejakerja', n:'Meja kerja + laci', e:'🖥️', cost:430, base:829, pk:'kardus', lv:3, cat:'Furnitur', size:'besar', pop:0.35, rakit:90},
  {id:'sofa', n:'Sofa 2 dudukan', e:'🛋️', cost:1150, base:2099, pk:'kardus', lv:3, cat:'Furnitur', size:'besar', pop:0.3, rakit:60},
  {id:'tv', n:'Smart TV 43"', e:'📺', cost:2350, base:3699, pk:'kayu', lv:4, cat:'Elektronik', size:'besar', pop:0.3, instal:150},
  {id:'kulkas', n:'Kulkas 2 pintu', e:'🧊', cost:2950, base:4399, pk:'kayu', lv:4, cat:'Elektronik', size:'besar', pop:0.25},
  {id:'ac', n:'AC 1 PK', e:'❄️', cost:2650, base:3999, pk:'bubble', lv:4, cat:'Elektronik', size:'besar', pop:0.3, instal:350, instalWajib:true}
];
const PID = Object.fromEntries(P.map(p => [p.id, p]));
const FEE = {'Rumah tangga':6.5, 'Furnitur':7.5, 'Elektronik':5.5};
const SIZE = {kecil:{n:'kecil', carry:1, hand:1}, sedang:{n:'sedang', carry:2, hand:3}, besar:{n:'besar', carry:4, hand:99}};
const PK = {
  plastik:{n:'Polymailer', r:0, use:{plastik:1}},
  kardus:{n:'Kardus + lakban', r:1, use:{kardus:1, lakban:1}},
  bubble:{n:'Bubble wrap + kardus', r:2, use:{bubble:1, kardus:1, lakban:1}},
  kayu:{n:'Packing kayu', r:3, use:{kayu:1, lakban:1}, lv:4}
};
const SUP = {
  plastik:{n:'Polymailer', e:'🛍️', unit:'pcs', pack:50, price:17.5},
  kardus:{n:'Kardus', e:'📦', unit:'pcs', pack:20, price:30},
  bubble:{n:'Bubble wrap', e:'🫧', unit:'lembar', pack:20, price:16},
  lakban:{n:'Lakban', e:'🧻', unit:'pakai', pack:20, price:12},
  kayu:{n:'Peti kayu', e:'🪵', unit:'peti', pack:4, price:140, lv:4}
};
const PROC_FEE = 1.25;      /* biaya proses pesanan Rp1.250 */
const PPH22 = 0.005;        /* PPh 22 0,5% omzet (PMK 37/2025) */
const XTRA = 0.04, XTRA_CAP = 10;
const ADS_COST = 25;
const PROT_RATE = 0.05, PROT_KOMISI = 0.15; /* premi proteksi 5% (dibayar pembeli), komisi penjual 15% dari premi */
const CICIL_MDR = 0.03;     /* cicilan 0%: biaya 3% ditanggung penjual */
const TEKNISI_WAGE = 90;
const CUTOFF = 990;
const WEEKLY = [60, 80, 120, 200, 300];
const LIVING = 15;

/* ---------- level & tugas ---------- */
const LV = [
  {n:'Penjual Baru', ic:'🌱', orders:[2, 3], tasks:[
    {t:'Selesaikan 5 pesanan', k:'done', v:5},
    {t:'Kirim surat pernyataan pajak (HP › Pajak)', k:'taxdoc'},
    {t:'Rating toko minimal 4,3', k:'rating', v:4.3},
    {t:'Tarik dana Saldo Penjual ke rekening', k:'withdraw', v:1}],
   unlock:['🗄️ Furnitur flat-pack: rak susun, kursi & meja lipat', '💬 Pembeli mulai nego harga', '🔧 Menu Upgrade toko', '🧍 Warga mampir beli di etalase', '🏬 Showroom di kios']},
  {n:'Penjual Aktif', ic:'🌿', orders:[3, 5], tasks:[
    {t:'Selesaikan 20 pesanan', k:'done', v:20},
    {t:'Rating toko minimal 4,4', k:'rating', v:4.4},
    {t:'Chat dibalas minimal 80%', k:'chat', v:80},
    {t:'Pengiriman telat maksimal 15%', k:'late', v:15},
    {t:'Pasang 1 upgrade toko', k:'upg', v:1}],
   unlock:['🌀 Elektronik kecil: kipas, rice cooker, setrika', '🛡️ Proteksi kerusakan (mitra asuransi)', '🛵 Kurir pickup ke kios', '😤 Komplain & retur', '🔴 Live jualan & 📣 iklan']},
  {n:'Penjual Terpercaya', ic:'⭐', orders:[4, 6], tasks:[
    {t:'Selesaikan 40 pesanan', k:'done', v:40},
    {t:'Rating toko minimal 4,5', k:'rating', v:4.5},
    {t:'Chat dibalas minimal 85%', k:'chat', v:85},
    {t:'Pengiriman telat maksimal 10%', k:'late', v:10},
    {t:'Pembatalan maksimal 5%', k:'cancel', v:5},
    {t:'Jual 3 proteksi', k:'prot', v:3},
    {t:'Omzet total ' + rp(5000), k:'omzet', v:5000}],
   unlock:['🚪 Furnitur besar: lemari, meja kerja, sofa', '🚚 Truk kargo buat barang besar', '🔧 JASA RAKIT ke rumah pembeli', '🧑‍💼 Pesanan reseller & Gratis Ongkir XTRA', '🏢 Kios direnovasi jadi ruko']},
  {n:'Penjual Bintang', ic:'🌟', orders:[5, 8], tasks:[
    {t:'Selesaikan 80 pesanan', k:'done', v:80},
    {t:'Rating toko minimal 4,6', k:'rating', v:4.6},
    {t:'Chat dibalas minimal 90%', k:'chat', v:90},
    {t:'Pengiriman telat maksimal 5%', k:'late', v:5},
    {t:'Pembatalan maksimal 3%', k:'cancel', v:3},
    {t:'Selesaikan 5 jasa rakit', k:'rakit', v:5},
    {t:'Omzet total ' + rp(30000), k:'omzet', v:30000}],
   unlock:['📺 Elektronik besar: TV, kulkas, AC', '🔌 Jasa instalasi (AC wajib, TV opsional)', '💳 Cicilan 0%', '👷 Rekrut teknisi', '🏭 Gudang & rak palet']},
  {n:'Penjual Unggulan', ic:'🏆', orders:[6, 9], tasks:[], unlock:[]}
];
const FEAT = {nego:1, upgrade:1, walk:1, pickup:2, komplain:2, live:2, prot:2, iklan:2, grosir:3, kargo:3, rakit:3, xtra:3, instal:4, cicilan:4, teknisi:4};
const feat = f => S.lv >= FEAT[f];

const UPG = [
  {k:'printer', n:'Printer resi thermal', cost:180, lv:1, d:'Resi tercetak otomatis waktu packing (kecuali mati listrik)'},
  {k:'meja', n:'Meja packing rapi', cost:90, lv:1, d:'Kemasan yang pas disorot otomatis'},
  {k:'sandal', n:'Sandal jepit baru', cost:70, lv:1, d:'Jalan 20% lebih cepat'},
  {k:'keranjang', n:'Keranjang picking', cost:60, lv:1, d:'Kapasitas bawa barang dari rak 6 → 9 slot'},
  {k:'wifi', n:'Wi-Fi kencang', cost:120, lv:1, d:'Sabar pembeli di chat 25% lebih lama'},
  {k:'kipas', n:'Kipas angin toko', cost:80, lv:1, d:'Energi terkuras 30% lebih pelan'},
  {k:'troli', n:'Troli paket', cost:150, lv:2, d:'Kapasitas antar ke agen 3 → 6 slot (paket sedang = 3 slot)'},
  {k:'kopi', n:'Mesin kopi', cost:110, lv:2, d:'Makan & ngopi malam memulihkan +40% energi'},
  {k:'ring', n:'Ring light & foto produk', cost:160, lv:2, d:'Konten produk malam hari lebih ampuh (+35% pesanan besok)'},
  {k:'cctv', n:'CCTV meja packing', cost:200, lv:2, d:'Bukti video: retur nakal lebih gampang ditolak'},
  {k:'obeng', n:'Obeng listrik & kunci L', cost:150, lv:3, d:'Merakit lebih rapi: salah langkah dimaafkan 1×'},
  {k:'perkakas', n:'Perkakas teknisi (bor, pompa vakum)', cost:450, lv:4, d:'Wajib buat jasa instalasi AC & TV'}
];
const COUR = ['KurirKilat', 'PaketCepat', 'ExpressKu', 'AntarAja'];
const HOUSES = [{x:-9, z:-0.4}, {x:36.6, z:-1.0}, {x:87, z:-0.3}];
const STEPS = {
  raksusun:['Pasang kaki tiang', 'Pasang rak 1', 'Pasang rak 2', 'Pasang rak 3', 'Pasang rak 4 & tutup tiang', 'Cek goyang'],
  mejalipat:['Buka lipatan kaki', 'Kunci engsel', 'Pasang karet kaki', 'Cek kerataan'],
  kipas:['Pasang dudukan', 'Pasang tiang', 'Pasang motor', 'Pasang baling-baling', 'Pasang jaring pengaman', 'Tes nyala'],
  lemari:['Cek kelengkapan part', 'Rakit rangka samping', 'Pasang panel atas & bawah', 'Pasang panel belakang', 'Pasang rak dalam', 'Pasang pintu & engsel', 'Pasang gagang', 'Setel pintu & cek kerataan'],
  mejakerja:['Pasang kaki meja', 'Pasang papan atas', 'Rakit laci', 'Pasang rel laci', 'Masukkan laci', 'Cek kerataan'],
  sofa:['Buka kemasan & plastik', 'Pasang sandaran', 'Pasang kaki sofa', 'Taruh bantal'],
  tv:['Ukur & tandai dinding', 'Bor & pasang bracket', 'Gantung TV', 'Rapikan kabel', 'Nyalakan & atur channel'],
  ac:['Pasang bracket unit indoor', 'Bor lubang pipa', 'Pasang unit indoor', 'Pasang unit outdoor', 'Sambung pipa & kabel', 'Vakum pipa', 'Tes dingin & cek bocor']
};
const EVT = {
  hujan:'🌧️ Musim hujan: orang rebahan dan belanja online, pesanan lebih ramai. Paket bisa telat sampai.',
  listrik:'🔌 Mati listrik bergilir: printer resi nggak jalan, resi ditulis manual.',
  kurir:'🚚 Ekspedisi lagi overload: antrean agen panjang, kurir & truk telat.',
  harbolnas:'🛍️ HARBOLNAS 12.12! Pesanan membanjir, banyak yang minta potongan.',
  kembar:'🎉 Tanggal kembar! Pesanan lebih ramai dari biasa.',
  gajian:'💸 Tanggal gajian: pembeli lagi banyak duit, pesanan naik.'
};
const TIPS = [
  'Pesanan masuk sebelum jam 12 wajib dikirim hari itu, Nak. Agen tutup 16:30.',
  'Lampu sama barang elektronik itu gampang pecah. Bubble wrap, jangan pelit!',
  'Barang gede kayak lemari nggak bisa dibawa ke agen. Tunggu truk kargo.',
  'Proteksi itu bikin tenang. Kalau barang rusak di jalan, asuransi yang ganti.',
  'Jasa rakit itu duitnya lumayan, tapi jangan sampai salah urutan. Pintu lemari belakangan!',
  'Uang dari marketplace baru cair kalau paket sudah sampai. Jangan kulakan kebanyakan.',
  'Saldo Penjual itu belum di rekening. Tarik dulu kalau mau belanja.',
  'Surat pernyataan omzet di bawah 500 juta itu penting, biar nggak kepotong PPh 0,5%.',
  'Chat jangan didiemin. Persentase chat dibalas itu dinilai marketplace.',
  'Kucing itu kalau dielus bikin semangat lagi.'
];
let DAY = 240;
const LIVE = 30, AGEN_CLOSE = (CUTOFF - 480) / 540, MAXCHAT = 4;
const SPEEDS = [['Santai', 360], ['Normal', 240], ['Cepat', 150]];
const BASE_DATE = new Date(2026, 11, 7);
const HARI = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'], BLN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const dateOf = d => new Date(BASE_DATE.getTime() + (d - 1) * 864e5);
const dateTxt = (d, long) => { const x = dateOf(d); return (long ? HARI[x.getDay()] : HARI[x.getDay()].slice(0, 3)) + ', ' + x.getDate() + ' ' + BLN[x.getMonth()] + (long ? ' ' + x.getFullYear() : ''); };

/* ---------- dunia 3D ---------- */
const SPD = 8.5, PR = 0.42;
const BOUNDS = {x0:-15, x1:95, z0:-6.1, z1:8.6};
const SOLIDS = [
  [-1.4, -7.4, -0.6, 0.6], [30.6, -7.4, 31.4, 0.6], [-1.4, -7.4, 31.4, -6.6],
  [2.9, -6.7, 8.1, -5.2], [10.4, -5.4, 14.6, -3.9], [17, -0.7, 22, 0.3], [24.3, -6.7, 27.7, -5.3],
  [0.2, 1.0, 3.6, 1.9], [33, -9.5, 40.2, -3], [41.6, -30, 62.4, -1.9], [67.8, -8.4, 80.2, -0.6], [81.5, -9, 92.5, -2],
  [-16, 7.6, 96, 9.4], [27.6, -6.6, 30.4, -5.6], [0.1, -4.7, 2.7, -2.3], [-13.4, -8.9, -4.6, -2.2]
];
const POLES = [[64.8, -3.2], [-3.5, -1]];
const SHOWROOM = [3.4, -1.6, 14.2, -0.5];

let S, timer = null, hubTab = 'laporan', pk = null, live = null, liveTimer = null, rk = null;
let padOpen = false, padTab = 'home', padSub = 'baru', rakOpen = false, packOpen = false, rakitOpen = false;
let worldOn = false, near = null, storyCur = null;
const keys = {}, joy = {x:0, y:0};

const u = k => !!S.up[k];
const unlocked = pid => S.lv >= PID[pid].lv;
const pickupOn = () => !!S && feat('pickup');
const UP = () => P.filter(p => unlocked(p.id));
const CARRY = () => u('keranjang') ? 9 : 6;
const HAND = () => u('troli') ? 6 : 3;
const carrySlots = () => Object.keys(S.carry).reduce((a, k) => a + (S.carry[k] || 0) * SIZE[PID[k].size].carry, 0);
const sizeOf = o => o.items.some(i => PID[i.pid].size === 'besar') ? 'besar' : o.items.some(i => PID[i.pid].size === 'sedang') ? 'sedang' : 'kecil';
const handSlots = ids => ids.reduce((a, id) => { const o = orderById(id); return a + (o ? SIZE[sizeOf(o)].hand : 1); }, 0);
const avg = () => S.ratings.length ? S.ratings.reduce((a, b) => a + b, 0) / S.ratings.length : 0;
const ratingTxt = () => S.ratings.length ? avg().toFixed(1) : 'baru';
const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const itemsTxt = its => its.map(i => i.q + '× ' + PID[i.pid].e + ' ' + PID[i.pid].n).join(', ');
const carryTotal = () => Object.values(S.carry).reduce((a, b) => a + b, 0);
const clockMin = () => 480 + Math.floor(Math.min(1, S.t / DAY) * 540);
const hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const clockTxt = () => hhmm(clockMin());
const nowAbs = () => S.day * 1440 + (S.phase === 'jual' ? clockMin() : 480);
const orderById = id => S.orders.find(o => o.id === id);
const byStatus = st => S.orders.filter(o => o.status === st);
const todayJobs = () => (S.jobs || []).filter(j => j.st === 'jadwal' && j.day === S.day);
const R3 = () => window.R || {};

function newGame() {
  const stock = Object.fromEntries(P.map(p => [p.id, 0]));
  Object.assign(stock, {lampu:6, gantungan:6, wadah:3});
  S = {day:1, lv:0, money:400, saldo:0, energy:100, ratings:[], reviews:[], stock, price:{}, deliv:[], up:{},
       sup:{plastik:20, kardus:6, bubble:6, lakban:12, kayu:0},
       orders:[], jobs:[], nid:101, chats:[], pend:[], sched:[], t:0, phase:'hub', ev:null, evDay:0, notes:[], story:['intro'],
       stat:{done:0, omzet:0, withdraw:0, upg:0, totalOrd:0, prot:0, rakit:0}, log:{ship:[], chat:[], ord:[]}, pen:0,
       taxDoc:false, ads:false, xtra:false, svc:{prot:false, rakit:false, instal:false, cicilan:false, teknisi:false}, boost:0, won:false,
       td:null, pl:{x:15, z:-2.2, a:Math.PI, tx:null, tz:null, ph:0, mv:false},
       carry:{}, hand:[], outbox:[], couriers:[], csched:[], ci:0, queue:2, queueT:0, agenWait:0, agenMax:1,
       liveUsed:false, walk:null, walkT:20, catT:-99, nightUsed:{}};
  P.forEach(p => S.price[p.id] = p.base);
  resetToday();
}
function resetToday() { S.td = {inc:0, exp:0, ordIn:0, ship:0, late:0, cancel:0, chatIn:0, chatAns:0, walk:0, rel:0, jasa:0}; }
function earn(x) { S.money += x; S.td.inc += x; }
function pay(x) { S.money -= x; S.td.exp += x; }
function pushLog(k, v) { S.log[k].push(v ? 1 : 0); if (S.log[k].length > 40) S.log[k].shift(); }
function metrics() {
  const L = S.log, pct = (a, def) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 100) : def;
  return {rating:avg(), chat:pct(L.chat, 100), late:pct(L.ship, 0), cancel:pct(L.ord, 0)};
}
function taskState(t) {
  const m = metrics();
  switch (t.k) {
    case 'done': return {ok:S.stat.done >= t.v, cur:Math.min(S.stat.done, t.v) + '/' + t.v};
    case 'taxdoc': return {ok:S.taxDoc, cur:S.taxDoc ? 'terkirim' : 'belum'};
    case 'rating': return {ok:S.ratings.length >= 3 && m.rating >= t.v, cur:S.ratings.length ? '★' + m.rating.toFixed(1) : 'belum ada'};
    case 'withdraw': return {ok:S.stat.withdraw >= t.v, cur:Math.min(S.stat.withdraw, t.v) + '/' + t.v};
    case 'chat': return {ok:m.chat >= t.v, cur:m.chat + '%'};
    case 'late': return {ok:S.log.ship.length >= 5 && m.late <= t.v, cur:m.late + '%'};
    case 'cancel': return {ok:m.cancel <= t.v, cur:m.cancel + '%'};
    case 'upg': return {ok:S.stat.upg >= t.v, cur:Math.min(S.stat.upg, t.v) + '/' + t.v};
    case 'prot': return {ok:S.stat.prot >= t.v, cur:Math.min(S.stat.prot, t.v) + '/' + t.v};
    case 'rakit': return {ok:S.stat.rakit >= t.v, cur:Math.min(S.stat.rakit, t.v) + '/' + t.v};
    case 'omzet': return {ok:S.stat.omzet >= t.v, cur:rp(Math.min(S.stat.omzet, t.v))};
  }
  return {ok:false, cur:''};
}
const tasksDone = () => LV[S.lv].tasks.filter(t => taskState(t).ok).length;

/* biaya & potongan per pesanan (jasa rakit/instal & premi proteksi dihitung terpisah) */
function feeOf(o) {
  const gross = o.price;
  if (!gross) return {gross:0, admin:0, proc:0, pph:0, xtra:0, cic:0, net:0, rate:0};
  const sum = o.items.reduce((a, i) => a + i.q * i.u, 0) || 1;
  const rate = o.items.reduce((a, i) => a + i.q * i.u * FEE[PID[i.pid].cat], 0) / sum / 100;
  const admin = gross * rate, proc = PROC_FEE, pph = o.pph ? gross * PPH22 : 0, xtra = o.xtra ? Math.min(gross * XTRA, XTRA_CAP) : 0, cic = o.cic ? gross * CICIL_MDR : 0;
  return {gross, admin, proc, pph, xtra, cic, rate, net:gross - admin - proc - pph - xtra - cic};
}
const heldOrders = () => S.orders.filter(o => o.status === 'dikirim' || o.status === 'pasang');
const heldTotal = () => heldOrders().reduce((a, o) => a + feeOf(o).net + (o.svcFee || 0), 0);

/* ---------- simpan otomatis tiap pagi ---------- */
const SAVE = 'olshop3d-save-v3';
function saveGame() { try { localStorage.setItem(SAVE, JSON.stringify({S, DAY})); } catch (e) {} }
function loadSave() { try { const d = JSON.parse(localStorage.getItem(SAVE)); return d && d.S && d.S.day ? d : null; } catch (e) { return null; } }
function clearSave() { try { localStorage.removeItem(SAVE); } catch (e) {} }
function continueGame() {
  const d = loadSave(); if (!d) return begin();
  S = d.S; DAY = d.DAY || 240;
  S.walk = null; S.chats = []; S.carry = {}; S.couriers = []; S.jobs = S.jobs || [];
  S.hand.forEach(id => S.outbox.push(id)); S.hand = [];
  showHub();
}

function toast(t, kind) {
  const d = document.createElement('div');
  d.className = 'toast ' + (kind || '');
  d.textContent = t;
  const box = $('#toasts');
  box.appendChild(d);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => d.remove(), 2800);
  if (kind === 'good') SFX.good(); else if (kind === 'bad') SFX.bad();
}
function toggleMute() { const on = SFX.toggle(); $('#bMute').textContent = on ? '🔊' : '🔇'; }

let hudB = 0;
function hud() {
  $('#hud').hidden = false;
  $('#bMute').textContent = SFX.on ? '🔊' : '🔇';
  $('#hClock').textContent = S.phase === 'jual' ? clockTxt() : S.phase === 'hub' ? '07:30' : '19:00';
  $('#hDate').textContent = dateTxt(S.day) + ' · Hari ' + S.day;
  $('#hMoney').textContent = rp(S.money);
  $('#hSaldo').textContent = 'Saldo ' + rp(S.saldo) + ' · tertahan ' + rp(heldTotal());
  $('#hRate').textContent = '★ ' + ratingTxt();
  $('#hEn').textContent = '⚡' + Math.round(S.energy) + '%';
  $('#hEnBar').style.width = Math.round(S.energy) + '%';
  $('#hEnBar').style.background = S.energy < 20 ? '#ef4444' : '#22c55e';
  const L = LV[S.lv];
  $('#hLvN').textContent = S.lv + 1;
  $('#hLvT').textContent = L.n;
  $('#hTask').textContent = L.tasks.length ? tasksDone() + '/' + L.tasks.length + ' tugas' : 'level maks';
  $('#hPen').hidden = !S.pen;
  $('#hPen').textContent = '⚠️ ' + S.pen + '/10 poin';
  $('#barFill').style.width = (S.phase === 'jual' ? Math.min(100, S.t / DAY * 100) : 0) + '%';
  const hb = Math.round($('#hud').getBoundingClientRect().bottom);
  if (hb !== hudB) { hudB = hb; document.documentElement.style.setProperty('--hudb', hb + 'px'); }
}
function openPerf() {
  if (!S) return;
  if (S.phase === 'jual') { if (!padOpen && !rakOpen && !packOpen && !rakitOpen) { openPad(); setPad('performa'); } }
  else if (S.phase === 'hub') setHub('performa');
}
function rate(n, why, buyer) {
  S.ratings.push(n);
  if (S.ratings.length > 50) S.ratings.shift();
  S.reviews.unshift({b:buyer || '', r:n, t:why, d:S.day});
  if (S.reviews.length > 30) S.reviews.pop();
}
function spend(e) { S.energy = clamp(S.energy - e * (u('kipas') ? 0.7 : 1), 0, 100); }
function closeModal() { $('#modal').hidden = true; padOpen = false; rakOpen = false; packOpen = false; rakitOpen = false; }
const blocked = () => padOpen || rakOpen || packOpen || rakitOpen;
function plPos(dy) { return {x:S.pl.x, y:dy || 2.7, z:S.pl.z}; }
function fx(text, col, pos, delay) { if (R3().fx) R3().fx(text, col || '#2b2118', pos || plPos(), delay || 0); }
function panel(html, opt) {
  opt = opt || {};
  const s = $('#screen');
  s.hidden = false;
  s.className = 'panel' + (opt.top ? ' top' : '');
  s.innerHTML = html;
  $('#play').hidden = true;
  if (R3().menu) R3().menu(opt.f === undefined ? 0.06 : opt.f, opt.view);
}

/* ================= Cerita ================= */
function storyPages(id) {
  if (id === 'intro') return [
    {w:'📖 Mulai dari kecil', t:'Kamu buka toko online perlengkapan rumah, <b>' + STORE + '</b>, dari kios kecil di depan rumah. Jualannya di marketplace <b>Tokoku</b>. Modal ' + rp(400) + ' dan beberapa barang kecil: lampu LED, gantungan baju, kotak penyimpanan.'},
    {w:'🏠 Mimpinya', t:'Nanti, kalau toko makin dipercaya: jual furnitur dan elektronik, kirim barang besar pakai truk kargo, tawarkan <b>proteksi kerusakan</b>, sampai buka <b>jasa rakit</b> dan <b>instalasi</b> ke rumah pembeli.'},
    {w:'💼 Kerjaan admin olshop', t:'Tiap hari: balas chat, cek pesanan, ambil barang, packing pakai kemasan yang pas, tempel resi, lalu serahkan ke agen sebelum <b>16:30</b>. Pesanan sebelum jam 12 wajib dikirim hari itu juga.'},
    {w:'💳 Soal duit', t:'Uang pembeli ditahan marketplace dan baru cair ke <b>Saldo Penjual</b> setelah paket sampai, dipotong biaya admin per kategori, biaya proses ' + rp(PROC_FEE) + ', dan PPh 0,5% kalau belum kirim surat pernyataan. Tarik saldo ke rekening sebelum kulakan.'},
    {w:'🎯 Target', t:'Selesaikan tugas tiap level dari 🌱 Penjual Baru sampai 🏆 Penjual Unggulan. 10 poin penalti (telat kirim, pesanan batal) bikin toko dibekukan.'}
  ];
  if (id.startsWith('lv')) {
    const i = +id.slice(2), L = LV[i];
    return [{w:'🎉 Naik level!', t:'<div class="lvup"><div class="lvbadge">' + (i + 1) + '</div><b>' + L.ic + ' ' + L.n + '</b></div>' +
      (LV[i - 1].unlock.length ? '<p>Yang terbuka sekarang:</p><div class="unl">' + LV[i - 1].unlock.map(x => '<div>' + x + '</div>').join('') + '</div>' : '') +
      (i === LV.length - 1 ? '<p><b>' + STORE + ' sekarang Penjual Unggulan!</b> Dari kios kecil, sekarang punya gudang, truk, dan teknisi sendiri.</p>' : '<p class="mute">Atur layanan baru di tab 🛠️ Layanan. Pesanan harian sekarang sekitar ' + L.orders[0] + '–' + L.orders[1] + '.</p>')}];
  }
  return [{w:'', t:''}];
}
function playStories(then) {
  if (!S.story.length) return then();
  const id = S.story.shift();
  storyCur = {pages:storyPages(id), i:0, then};
  if (id.startsWith('lv')) { SFX.win(); if (R3().confetti) R3().confetti(); }
  renderStory();
}
function renderStory() {
  const p = storyCur.pages[storyCur.i], last = storyCur.i >= storyCur.pages.length - 1;
  if (S && S.phase !== 'jual') hud();
  panel('<div class="card story"><div class="who">' + p.w + '</div><div class="msg" style="font-size:16.5px">' + p.t + '</div></div>' +
    '<button class="big" onclick="storyNext()">' + (last ? 'Mantap, lanjut!' : 'Berikutnya ›') + '</button>', {f:0.05, view:'story'});
}
function storyNext() {
  if (!storyCur) return;
  SFX.click();
  storyCur.i++;
  if (storyCur.i >= storyCur.pages.length) { const f = storyCur.then; storyCur = null; playStories(f); }
  else renderStory();
}

/* ================= Layar awal ================= */
function showStart() {
  S = null;
  stopWorld();
  $('#hud').hidden = true;
  const sv = loadSave();
  panel(
    '<div class="logo"><span class="ic">🏠</span><div><h1>Olshop Simulator 3D</h1><small>' + STORE + ' · dari kios kecil sampai gudang</small></div></div>' +
    '<p>Kelola toko online perlengkapan rumah dari kios kampung. Mulai jual barang kecil, lalu furnitur & elektronik, kirim pakai truk kargo, tawarkan <b>proteksi</b>, sampai buka <b>jasa rakit</b> dan <b>instalasi</b>.</p>' +
    '<ul class="how">' +
    '<li><b>Jalan</b>: joystick kiri bawah, WASD/panah, atau klik/tap tanah. Dekati benda, tekan tombol aksi (E / Spasi).</li>' +
    '<li><b>HP</b> 📱 (Q): chat, pesanan, kulakan, kemasan, harga, keuangan, pajak, layanan, level.</li>' +
    '<li><b>Alur</b>: <i>Perlu dikemas</i> → ambil barang → packing + resi → <i>Siap kirim</i> → agen / kurir / truk kargo → <i>Dikirim</i> → (rakit/instal) → dana cair.</li>' +
    '<li><b>Batas kirim</b> 16:30. Telat = poin penalti. Lewat sehari = pesanan batal otomatis.</li>' +
    '<li>Potongan realistis: biaya admin per kategori (termasuk PPN), biaya proses Rp1.250, PPh 22 0,5% (PMK 37/2025).</li></ul>' +
    (sv ? '<button class="big alt" onclick="continueGame()">▶ Lanjutkan (' + dateTxt(sv.S.day) + ', Lv' + (sv.S.lv + 1) + ')</button>' : '') +
    '<button class="big" onclick="begin()">' + (sv ? 'Main dari awal' : 'Mulai kerja') + '</button>' +
    '<p class="mute" style="text-align:center">Prototipe v0.8 · toko & marketplace fiktif · model 3D dibuat di Blender · angka biaya disederhanakan</p>',
    {top:true, f:0.68, view:'start'});
}
function begin() { SFX.click(); clearSave(); newGame(); showHub(); }

/* ================= Isi HP & panel pagi ================= */
function lockBox(lv, what) { return '<div class="empty">🔒 ' + what + ' terbuka di <b>Level ' + (lv + 1) + '</b> (' + LV[lv].n + ').</div>'; }
function avail(pid) {
  const want = byStatus('baru').reduce((a, o) => a + o.items.filter(i => i.pid === pid).reduce((x, i) => x + i.q, 0), 0);
  return S.stock[pid] + (S.carry[pid] || 0) - want;
}
function incoming(pid) { return S.deliv.filter(d => d.pid === pid).reduce((a, d) => a + d.q, 0); }
function bodyKulakan() {
  const f = S.rush ? 1.2 : 1;
  let cat = '';
  return '<p class="mute" style="margin-top:0">Bayar dari <b>rekening</b> (' + rp(S.money) + '). Barang dari distributor tiba besok pagi.</p>' +
    '<button class="act" style="margin-bottom:10px" onclick="toggleRush()">' + (S.rush ? '☑' : '☐') + ' Kirim instan (+20%, tiba hari ini sekitar jam 12:00)</button>' +
    P.map(p => {
      const head = p.cat + p.lv !== cat ? (cat = p.cat + p.lv, '<div class="mute catn">' + p.cat + ' · Level ' + (p.lv + 1) + '</div>') : '';
      if (!unlocked(p.id)) return head + '<div class="prow lock"><div style="font-size:24px">🔒</div><div class="n">' + p.n + '<br><small>Terbuka di Level ' + (p.lv + 1) + '</small></div></div>';
      const c = Math.round(p.cost * f * 10) / 10;
      return head + '<div class="prow"><div style="font-size:24px">' + p.e + '</div><div class="n">' + p.n + ' <small class="sz">' + SIZE[p.size].n + '</small>' +
        '<br><small>Modal ' + rp(c) + ' · stok <b>' + S.stock[p.id] + '</b> · dipesan ' + Math.max(0, S.stock[p.id] + (S.carry[p.id] || 0) - avail(p.id)) + ' · di jalan ' + incoming(p.id) + '</small></div>' +
        '<button ' + (S.money < c ? 'disabled' : '') + ' onclick="orderStock(\'' + p.id + '\',1)">+1</button>' +
        (p.size === 'besar' ? '' : '<button ' + (S.money < c * 5 ? 'disabled' : '') + ' onclick="orderStock(\'' + p.id + '\',5)">+5</button>') + '</div>';
    }).join('') +
    '<p class="mute">Stok yang tampil di Tokoku = stok gudang dikurangi yang sudah dipesan. Kalau 0, produk tampil "habis".</p>';
}
function bodyKemasan() {
  return '<p class="mute" style="margin-top:0">Toko kemasan sebelah, barang langsung datang. Bayar dari rekening.</p>' +
    Object.keys(SUP).filter(k => !SUP[k].lv || S.lv >= SUP[k].lv).map(k => {
      const s = SUP[k];
      return '<div class="prow"><div style="font-size:26px">' + s.e + '</div><div class="n">' + s.n + '<br><small>Sisa <b' + (S.sup[k] < 4 ? ' style="color:var(--bad)"' : '') + '>' + S.sup[k] + '</b> ' + s.unit + ' · 1 pak isi ' + s.pack + ' = ' + rp(s.price) + '</small></div>' +
        '<button ' + (S.money < s.price ? 'disabled' : '') + ' onclick="buySup(\'' + k + '\')">+1 pak</button></div>';
    }).join('') +
    '<p class="mute">Polymailer: 1 polymailer. Kardus: kardus + lakban. Bubble: bubble + kardus + lakban.' + (S.lv >= 4 ? ' Packing kayu: peti + lakban (wajib aman buat TV & kulkas).' : '') + '</p>';
}
function bodyHarga() {
  return UP().map(p => {
    const pr = S.price[p.id], f = feeOf({price:pr, items:[{pid:p.id, q:1, u:pr}], pph:!S.taxDoc});
    return '<div class="prow"><div style="font-size:24px">' + p.e + '</div><div class="n">' + p.n +
      '<br><small>Modal ' + rp(p.cost) + ' · pasar ' + rp(p.base) + ' · terima ±' + rp(f.net) + ' · untung ±' + rp(f.net - p.cost) + '</small></div>' +
      '<button onclick="setPrice(\'' + p.id + '\',-1)">−</button><b style="min-width:84px;text-align:center">' + rp(pr) + '</b>' +
      '<button onclick="setPrice(\'' + p.id + '\',1)">+</button></div>';
  }).join('') + '<p class="mute">Biaya admin: rumah tangga 6,5%, furnitur 7,5%, elektronik 5,5% (termasuk PPN). Harga di atas pasar bikin pembeli mikir dua kali.</p>';
}
function feeTable(f, title) {
  return '<div class="sum">' + (title ? '<span><b>' + title + '</b></span><b></b>' : '') +
    '<span>Harga produk</span><b>' + rp(f.gross) + '</b>' +
    '<span>Biaya admin ' + (Math.round(f.rate * 1000) / 10).toLocaleString('id-ID') + '% <small>(termasuk PPN)</small></span><b>−' + rp(f.admin) + '</b>' +
    '<span>Biaya proses pesanan</span><b>−' + rp(f.proc) + '</b>' +
    (f.xtra ? '<span>Gratis Ongkir XTRA 4%</span><b>−' + rp(f.xtra) + '</b>' : '') +
    (f.cic ? '<span>Cicilan 0% (MDR 3%)</span><b>−' + rp(f.cic) + '</b>' : '') +
    '<span>PPh 22 0,5% <small>(PMK 37/2025)</small></span><b>' + (f.pph ? '−' + rp(f.pph) : 'Rp0 ✓') + '</b>' +
    '<span><b>Diterima di Saldo Penjual</b></span><b style="color:var(--good)">' + rp(f.net) + '</b></div>';
}
function bodyKeuangan() {
  const ex = UP()[UP().length - 1], exP = S.price[ex.id];
  const f = feeOf({price:exP, items:[{pid:ex.id, q:1, u:exP}], pph:!S.taxDoc, xtra:S.xtra, cic:S.svc.cicilan && exP >= 1000});
  return '<div class="sum"><span>🏦 Rekening (uang tunai)</span><b>' + rp(S.money) + '</b>' +
    '<span>🏪 Saldo Penjual Tokoku</span><b>' + rp(S.saldo) + '</b>' +
    '<span>⏳ Dana tertahan (' + heldOrders().length + ' pesanan)</span><b>' + rp(heldTotal()) + '</b></div>' +
    '<button class="big" ' + (S.saldo <= 0 ? 'disabled' : '') + ' onclick="withdraw()">Tarik ' + rp(Math.max(0, S.saldo)) + ' ke rekening</button>' +
    '<p class="mute">Hari ini: masuk ' + rp(S.td.inc) + ' · keluar ' + rp(S.td.exp) + ' · dana cair ' + rp(S.td.rel) + ' · jasa ' + rp(S.td.jasa) + '</p>' +
    '<h3 class="sub">Contoh potongan 1 pesanan</h3>' + feeTable(f, '1× ' + ex.e + ' ' + ex.n) +
    '<p class="mute">Jasa rakit/instalasi dibayar penuh ke Saldo Penjual setelah pekerjaan selesai. Premi proteksi dibayar pembeli ke mitra asuransi; kamu dapat komisi 15%.</p>' +
    '<p class="mute">Biaya tetap: biaya hidup ' + rp(LIVING) + '/hari, sewa tempat + listrik + kuota ' + rp(WEEKLY[S.lv]) + ' tiap Senin' + (S.svc.teknisi ? ', gaji teknisi ' + rp(TEKNISI_WAGE) + '/hari kerja' : '') + '.</p>' +
    bodyPajak();
}
function bodyPajak() {
  return '<h3 class="sub">🧾 Pajak</h3>' +
    '<div class="card"><div class="msg"><b>PPh Pasal 22 marketplace 0,5%</b><br><small>Sesuai PMK 37/2025, marketplace memungut 0,5% dari omzet penjual (harga barang, tanpa ongkir & PPN). Penjual orang pribadi dengan omzet ≤ Rp500 juta setahun bebas pungutan asal kirim surat pernyataan.</small></div>' +
    (S.taxDoc ? '<div class="banner" style="margin:0">✅ Surat pernyataan omzet ≤ Rp500 juta sudah terkirim. Omzet sejauh ini: ' + rp(S.stat.omzet) + '.</div>'
      : '<button class="act" onclick="sendTaxDoc()">📤 Kirim surat pernyataan omzet ≤ Rp500 juta</button>') + '</div>' +
    '<div class="card"><div class="msg"><b>PPN 12%</b><br><small>Biaya admin & layanan marketplace sudah termasuk PPN (12% × DPP 11/12, efektif 11%). Kamu belum PKP (omzet < Rp4,8 miliar/tahun), jadi nggak memungut PPN dari pembeli.</small></div></div>' +
    '<p class="mute">Angka disederhanakan untuk game. Aturan & tarif asli: cek Seller Center dan pajak.go.id.</p>';
}
function bodyPerforma() {
  const m = metrics(), L = LV[S.lv];
  return '<div class="lvcard"><div class="lvbadge">' + (S.lv + 1) + '</div><div><b>' + L.ic + ' ' + L.n + '</b><br><small>' + (L.tasks.length ? 'Tugas naik ke Level ' + (S.lv + 2) + ' (' + LV[S.lv + 1].n + ')' : 'Level tertinggi! Toko kamu Penjual Unggulan.') + '</small></div></div>' +
    L.tasks.map(t => { const s = taskState(t); return '<div class="task ' + (s.ok ? 'ok' : '') + '"><span>' + (s.ok ? '✅' : '⬜') + ' ' + t.t + '</span><b>' + s.cur + '</b></div>'; }).join('') +
    (L.tasks.length ? '<p class="mute">Semua tugas beres → naik level besok pagi. Persentase dihitung dari 40 kejadian terakhir.</p>' : '') +
    (L.tasks.length ? '<div class="mute">Kebuka di level berikutnya:</div><div class="unl sm">' + L.unlock.map(x => '<div>' + x + '</div>').join('') + '</div>' : '') +
    '<h3 class="sub">📈 Performa toko</h3><div class="sum">' +
    '<span>Rating (' + S.ratings.length + ' ulasan)</span><b>★ ' + ratingTxt() + '</b>' +
    '<span>Chat dibalas</span><b>' + m.chat + '%</b>' +
    '<span>Pengiriman telat</span><b>' + m.late + '%</b>' +
    '<span>Pesanan batal</span><b>' + m.cancel + '%</b>' +
    '<span>Pesanan selesai · jasa rakit/instal</span><b>' + S.stat.done + ' · ' + S.stat.rakit + '</b>' +
    '<span>Proteksi terjual</span><b>' + S.stat.prot + '</b>' +
    '<span>Omzet total</span><b>' + rp(S.stat.omzet) + '</b>' +
    '<span>Poin penalti minggu ini</span><b style="color:' + (S.pen >= 6 ? 'var(--bad)' : 'inherit') + '">' + S.pen + ' / 10</b></div>' +
    '<p class="mute">Telat kirim +1 poin, batal +2 poin, teknisi nggak datang +1 poin. Direset tiap Senin. 10 poin = toko dibekukan.</p>' +
    (S.reviews.length ? '<h3 class="sub">💬 Ulasan terbaru</h3>' + S.reviews.slice(0, 5).map(r => '<div class="rev"><b>' + stars(r.r) + '</b> ' + r.b + '<br><small>' + r.t + '</small></div>').join('') : '');
}
function bodyUpgrade() {
  if (!feat('upgrade')) return lockBox(FEAT.upgrade, 'Upgrade toko');
  return '<p class="mute" style="margin-top:0">Bayar dari rekening (' + rp(S.money) + ').</p>' + UPG.map(g => {
    if (S.lv < g.lv) return '<div class="prow lock"><div class="n"><b>🔒 ' + g.n + '</b><br><small>Terbuka di Level ' + (g.lv + 1) + '</small></div></div>';
    return '<div class="prow"><div class="n"><b>' + g.n + '</b><br><small>' + g.d + '</small></div>' +
      (u(g.k) ? '<span>✔</span>' : '<button ' + (S.money < g.cost ? 'disabled' : '') + ' onclick="buyUpg(\'' + g.k + '\')">' + rp(g.cost) + '</button>') + '</div>';
  }).join('');
}
function svcCard(f, k, title, desc) {
  if (!feat(f)) return '<div class="card lockc"><div class="msg"><b>🔒 ' + title + '</b><br><small>Terbuka di Level ' + (FEAT[f] + 1) + '. ' + desc + '</small></div></div>';
  const on = k === 'ads' ? S.ads : k === 'xtra' ? S.xtra : S.svc[k];
  return '<div class="card"><div class="msg"><b>' + title + '</b><br><small>' + desc + '</small></div><button class="act ' + (on ? 'onb' : '') + '" onclick="toggleSvc(\'' + k + '\')">' + (on ? '☑ Aktif' : '☐ Aktifkan') + '</button></div>';
}
function bodyLayanan() {
  return '<p class="mute" style="margin-top:0">Layanan tambahan muncul di halaman checkout pembeli. Makin lengkap, makin dipercaya, tapi ada risikonya.</p>' +
    svcCard('prot', 'prot', '🛡️ Proteksi kerusakan', 'Mitra asuransi. Pembeli elektronik/furnitur bisa tambah premi 5%. Kamu dapat komisi 15% dari premi, dan kalau barang rusak di jalan, klaim ditanggung asuransi (nggak perlu refund).') +
    svcCard('rakit', 'rakit', '🔧 Jasa rakit', 'Pembeli furnitur bisa pesan jasa rakit. Setelah paket sampai, kamu datang ke rumahnya dan merakit (mini-game urutan). Ongkos rakit masuk penuh. Nggak datang = rating jelek + poin penalti.') +
    svcCard('instal', 'instal', '🔌 Jasa instalasi', 'AC wajib dipasang teknisi, TV opsional (bracket dinding). Butuh upgrade Perkakas teknisi.') +
    svcCard('cicilan', 'cicilan', '💳 Cicilan 0%', 'Barang ≥ Rp1 juta lebih laku (+30%), tapi biaya MDR 3% kamu yang tanggung.') +
    svcCard('teknisi', 'teknisi', '👷 Rekrut teknisi', 'Jadwal rakit/instal yang belum kamu kerjakan diselesaikan teknisi di akhir hari. Gaji ' + rp(TEKNISI_WAGE) + ' per hari ada jadwal.') +
    svcCard('iklan', 'ads', '📣 Iklan toko', 'Biaya ' + rp(ADS_COST) + '/hari dari rekening tiap buka toko. Pesanan +35%.') +
    svcCard('xtra', 'xtra', '🚚 Gratis Ongkir XTRA', 'Biaya layanan 4% per pesanan (maks ' + rp(XTRA_CAP) + '). Pesanan +25%.');
}
function bodyLaporan() {
  const urgent = S.orders.filter(o => (o.status === 'baru' || o.status === 'siap') && Math.floor(o.due / 1440) <= S.day);
  return (S.notes.length ? S.notes.map(n => '<div class="banner">' + n + '</div>').join('') : '<div class="banner">Pagi yang tenang. Belum ada kabar baru.</div>') +
    (S.ev ? '<div class="banner ev">' + EVT[S.ev] + '</div>' : '') +
    '<div class="sum"><span>📋 Perlu dikemas</span><b>' + byStatus('baru').length + '</b>' +
    '<span>📦 Siap kirim</span><b>' + byStatus('siap').length + '</b>' +
    '<span>🚚 Dikirim (dana tertahan)</span><b>' + byStatus('dikirim').length + '</b>' +
    (feat('rakit') ? '<span>🔧 Jadwal rakit/instal hari ini</span><b>' + todayJobs().length + '</b>' : '') +
    '<span>⏰ Wajib kirim hari ini</span><b style="color:' + (urgent.length ? 'var(--bad)' : 'inherit') + '">' + urgent.length + '</b></div>' +
    '<p class="mute">Tugas level: ' + (LV[S.lv].tasks.length ? tasksDone() + '/' + LV[S.lv].tasks.length + ' beres (lihat tab Level)' : 'level maks') + '</p>';
}

function refresh() {
  if (S.phase === 'hub') renderHub();
  else if (S.phase === 'jual') { if (padOpen && !live) renderPad(); renderOrds(); updateAct(); hud(); }
}
function toggleRush() { S.rush = !S.rush; SFX.click(); refresh(); }
function orderStock(pid, q) {
  const c = PID[pid].cost * (S.rush ? 1.2 : 1) * q;
  if (S.money < c) return;
  pay(c);
  S.deliv.push({pid, q, day:S.rush ? S.day : S.day + 1, when:S.rush ? 'siang' : 'pagi'});
  SFX.coin(); hud(); refresh();
}
function buySup(k) { const s = SUP[k]; if (S.money < s.price) return; pay(s.price); S.sup[k] += s.pack; SFX.coin(); hud(); refresh(); }
function setPrice(pid, d) {
  const p = PID[pid], step = p.base >= 1000 ? 50 : p.base >= 200 ? 10 : p.base >= 60 ? 5 : p.base >= 30 ? 2 : 1;
  S.price[pid] = clamp(S.price[pid] + d * step, p.cost + 2, Math.round(p.base * 1.5));
  SFX.click(); refresh();
}
function buyUpg(k) {
  const g = UPG.find(x => x.k === k);
  if (S.money < g.cost || u(k) || S.lv < g.lv) return;
  pay(g.cost); S.up[k] = true; S.stat.upg++;
  toast('🔧 ' + g.n + ' terpasang', 'good');
  hud(); refresh();
}
function withdraw() {
  if (S.saldo <= 0) return;
  const x = S.saldo; S.saldo = 0; S.money += x; S.stat.withdraw++;
  toast('🏦 ' + rp(x) + ' ditarik ke rekening', 'good'); SFX.coin();
  hud(); refresh();
}
function sendTaxDoc() {
  if (S.taxDoc) return;
  S.taxDoc = true;
  S.orders.filter(o => ['baru', 'siap', 'dikirim', 'pasang'].includes(o.status)).forEach(o => o.pph = false);
  toast('📤 Surat pernyataan terkirim. PPh 22 nggak dipotong lagi.', 'good');
  hud(); refresh();
}
function toggleSvc(k) {
  if (k === 'ads') S.ads = !S.ads; else if (k === 'xtra') S.xtra = !S.xtra; else S.svc[k] = !S.svc[k];
  if (k === 'instal' && S.svc.instal && !u('perkakas')) toast('⚠️ Jangan lupa beli Perkakas teknisi di Upgrade', 'bad');
  SFX.click(); refresh();
}

/* ================= Pagi ================= */
function rollEvent() {
  const x = dateOf(S.day), dd = x.getDate(), mm = x.getMonth() + 1;
  if (dd === 12 && mm === 12) return 'harbolnas';
  if (dd === mm && feat('grosir')) return 'kembar';
  if (dd === 25 || dd === 1) return 'gajian';
  if (S.day < 3) return null;
  const r = Math.random();
  return r < 0.32 ? 'hujan' : r < 0.4 ? 'listrik' : r < 0.48 ? 'kurir' : null;
}
function judge(o) {
  const q = o.q || {};
  let r = 5, why = pick(['Barang sesuai, packing rapi 👍', 'Mantap, sesuai deskripsi', 'Pengiriman cepat, recommended seller', 'Bagus kak, makasih']);
  let refund = false, broken = false;
  if (q.missing && q.wrong) { r = 1; why = 'Barang yang datang salah! Minta refund.'; refund = true; }
  else if (q.missing) { r = 2; why = 'Barangnya kurang, ajukan pengembalian dana.'; refund = true; }
  else if (q.rank < q.need) {
    const gap = q.need - q.rank;
    if ((q.need >= 2 && Math.random() < 0.45 + gap * 0.15) || (sizeOf(o) === 'besar' && Math.random() < 0.4)) broken = true;
    else if (q.need === 1) { r = 3; why = 'Kemasannya tipis, barang penyok.'; }
    else { r = 4; why = 'Untung nggak rusak, lain kali packing lebih aman ya.'; }
  } else if (q.extra) why = 'Paket rapi, tapi ada barang lebih kirim.';
  if (o.late && !refund) { r = Math.max(1, r - 1); why += ' Tapi dikirimnya telat.'; }
  if (o.rude) r = Math.max(1, r - 1);
  if (r === 5 && Math.random() < 0.12) { r = 4; why = 'Oke, sesuai.'; }
  return {r, why, refund, broken};
}
/* paket sampai: kalau ada jasa rakit/instal → jadwal kunjungan; kalau tidak → selesai */
function arrive(o) {
  const J = judge(o);
  o.judge = J;
  if (J.broken && o.prot) { o.claim = true; J.broken = false; J.r = 4; J.why = 'Barang rusak di jalan, tapi klaim proteksi cepat diproses 👍'; }
  if (o.svc && !J.refund && !J.broken) {
    o.status = 'pasang';
    const j = {id:S.nid++, oid:o.id, type:o.svc, house:Math.floor(Math.random() * HOUSES.length), day:S.day, from:540, to:960, st:'jadwal', tries:0};
    S.jobs.push(j);
    return {job:j};
  }
  return {net:complete(o, J)};
}
function complete(o, J) {
  J = J || o.judge || judge(o);
  o.status = 'selesai';
  S.stat.done++; S.stat.omzet += o.price;
  if (J.broken) {
    if (feat('komplain')) { S.pend.push({type:'komplain', oid:o.id, at:rnd(0.05, 0.3) * DAY}); o.held = true; }
    else { J.r = 2; J.why = 'Barang rusak di jalan 😭'; J.refund = true; }
  }
  if (J.refund) { o.refund = true; rate(J.r, J.why, o.buyer); return 0; }
  const f = feeOf(o);
  let net = f.net + (o.svcDone ? o.svcFee || 0 : 0) + (o.prem ? o.prem * PROT_KOMISI : 0);
  S.saldo += net; S.td.rel += net;
  if (!o.held) rate(J.r, J.why, o.buyer);
  return net;
}
function cancelOrder(o, why, sys) {
  if (o.status === 'siap') { o.items.forEach(i => S.stock[i.pid] += i.q); S.outbox = S.outbox.filter(id => id !== o.id); }
  o.status = 'batal'; o.why = why;
  pushLog('ord', true); S.pen += 2; S.td.cancel++;
  toast('❌ Pesanan #' + o.id + ' ' + o.buyer + ' dibatalkan' + (sys ? ' sistem' : '') + ' (+2 poin penalti)', 'bad');
}
function sweepCancel() {
  const now = nowAbs();
  S.orders.filter(o => (o.status === 'baru' || o.status === 'siap') && now > o.due + 1440).forEach(o => {
    cancelOrder(o, 'Lewat batas kirim', true);
    S.notes.push('❌ Pesanan #' + o.id + ' (' + o.buyer + ') dibatalkan sistem karena lewat batas kirim. +2 poin penalti.');
  });
}
function demandMult() {
  let m = 1;
  if (S.ratings.length >= 3) m *= clamp(1 + (avg() - 4.4) * 0.5, 0.55, 1.25);
  if (S.ads) m *= 1.35;
  if (S.xtra) m *= 1.25;
  if (S.svc.prot) m *= 1.05;
  m *= 1 + (S.boost || 0);
  const ev = S.ev;
  if (ev === 'hujan') m *= 1.2; if (ev === 'harbolnas') m *= 2; if (ev === 'kembar') m *= 1.6; if (ev === 'gajian') m *= 1.3;
  return m;
}
function morning() {
  S.notes = [];
  resetToday();
  const N = S.notes;
  if (S.day > 1 && dateOf(S.day).getDay() === 1) {
    if (S.pen) N.push('🧾 Poin penalti minggu lalu (' + S.pen + ') direset.');
    S.pen = 0;
    const c = WEEKLY[S.lv]; pay(c);
    N.push('🏠 Bayar sewa tempat + listrik + kuota mingguan ' + rp(c) + ' dari rekening.');
  }
  const got = S.deliv.filter(d => d.when === 'pagi' && d.day <= S.day);
  got.forEach(d => S.stock[d.pid] += d.q);
  S.deliv = S.deliv.filter(d => !got.includes(d));
  if (got.length) N.push('🚚 Kiriman distributor datang: ' + got.map(d => d.q + '× ' + PID[d.pid].e).join(', ') + '.');
  let rel = 0, cnt = 0, refunds = 0, claims = 0;
  const jobsNew = [];
  S.orders.filter(o => o.status === 'dikirim' && o.arriveDay <= S.day).forEach(o => {
    const r = arrive(o);
    if (r.job) jobsNew.push(r.job); else { rel += r.net; cnt++; if (o.refund) refunds++; }
    if (o.claim) claims++;
  });
  if (cnt) N.push('✅ ' + cnt + ' paket sampai dan dikonfirmasi pembeli. Dana cair ke Saldo Penjual: <b>' + rp(rel) + '</b> (sudah dipotong biaya).' + (refunds ? ' ' + refunds + ' pesanan direfund.' : ''));
  if (claims) N.push('🛡️ ' + claims + ' barang rusak di jalan, tapi ditanggung proteksi. Nggak perlu refund.');
  jobsNew.forEach(j => { const o = orderById(j.oid); N.push('🔧 Jadwal ' + (j.type === 'instal' ? 'instalasi' : 'rakit') + ' ' + itemsTxt(o.items) + ' di rumah ' + o.buyer + ' hari ini 09:00–16:00.'); });
  const newRev = S.reviews.filter(r => r.d === S.day);
  if (newRev.length) N.push('💬 Ulasan baru: ' + newRev.slice(0, 3).map(r => stars(r.r) + ' "' + r.t + '"').join(' · '));
  if (S.saldo > 0 && S.money < 100) N.push('💡 Rekening tipis. Tarik Saldo Penjual dulu (tab Keuangan) sebelum kulakan.');
  sweepCancel();
  S.ev = rollEvent();
  const nn = S.day === 1 ? 1 : Math.round(rnd(LV[S.lv].orders[0], LV[S.lv].orders[1]) * demandMult() * 0.35);
  let made = 0;
  for (let i = 0; i < nn; i++) if (newOrder({night:true, items:S.day === 1 ? [{pid:'lampu', q:2}] : null, buyer:S.day === 1 ? 'Rina' : null, force:S.day === 1})) made++;
  if (made) N.push('🛒 ' + made + ' pesanan masuk tadi malam. <b>Wajib dikirim hari ini sebelum 16:30.</b>');
  byStatus('dikirim').forEach(o => { if (Math.random() < 0.25) S.pend.push({type:'lacak', oid:o.id, at:rnd(0.1, 0.7) * DAY}); });
  if (feat('komplain') && Math.random() < 0.3) S.pend.push({type:'retur', at:rnd(0.2, 0.7) * DAY});
  if (S.boost) N.push('📸 Konten semalam jalan: pesanan hari ini lebih ramai.');
  if (!S.taxDoc && S.day >= 2) N.push('🧾 Kamu belum kirim surat pernyataan pajak, jadi tiap pesanan kepotong PPh 0,5%. Kirim lewat tab Keuangan.');
  if (S.day === 1) N.push('👋 Hari pertama. Mulai pelan-pelan: cuma barang rumah tangga kecil. Buka toko, lalu ikuti petunjuk di kiri atas.');
  if (S.pen >= 6) N.push('⚠️ Poin penalti ' + S.pen + '/10. Hati-hati, 10 poin = toko dibekukan.');
  levelCheck();
}
function levelCheck() {
  while (S.lv < LV.length - 1 && LV[S.lv].tasks.every(t => taskState(t).ok)) {
    S.lv++;
    S.story.push('lv' + S.lv);
    UP().filter(p => p.lv === S.lv).forEach(p => { const n = p.size === 'besar' ? 1 : 2; S.stock[p.id] += n; S.notes.push('🎁 Distributor kasih ' + n + ' unit ' + p.e + ' ' + p.n + ' buat contoh showroom & mulai jualan.'); });
    if (S.lv === 4) { S.sup.kayu += 4; S.notes.push('🪵 Bonus 4 peti kayu buat packing TV & kulkas.'); }
  }
}
function showHub() {
  S.phase = 'hub';
  stopWorld();
  closeModal();
  if (S.evDay !== S.day) { S.evDay = S.day; morning(); hubTab = 'laporan'; }
  saveGame();
  playStories(() => { if (S.lv === LV.length - 1 && !S.won) { S.won = true; saveGame(); return showEnd('menang'); } renderHub(); });
}
function renderHub() {
  S.phase = 'hub';
  hud();
  const tabs = [['laporan','📋 Laporan'], ['kulakan','🛒 Kulakan'], ['kemasan','📦 Kemasan'], ['harga','🏷️ Harga'], ['keuangan','💳 Keuangan'], ['layanan','🛠️ Layanan'], ['performa','📈 Level'], ['upgrade','🔧 Upgrade']];
  const B = {laporan:bodyLaporan, kulakan:bodyKulakan, kemasan:bodyKemasan, harga:bodyHarga, keuangan:bodyKeuangan, layanan:bodyLayanan, performa:bodyPerforma, upgrade:bodyUpgrade};
  const keep = $('#screen').scrollTop;
  panel(
    '<h2>☀️ ' + dateTxt(S.day, true) + '</h2>' +
    '<div class="tabs">' + tabs.map(t => '<button class="' + (hubTab === t[0] ? 'on' : '') + '" onclick="setHub(\'' + t[0] + '\')">' + t[1] + '</button>').join('') + '</div>' +
    B[hubTab]() +
    '<div class="mute">Kecepatan hari:</div><div class="tabs">' + SPEEDS.map(x => '<button class="' + (DAY === x[1] ? 'on' : '') + '" onclick="setSpeed(' + x[1] + ')">' + x[0] + ' (' + Math.round(x[1] / 60 * 10) / 10 + ' mnt)</button>').join('') + '</div>' +
    '<button class="big" onclick="startDay()">Buka toko 🏪</button>', {f:0.05, view:'hub'});
  $('#screen').scrollTop = keep;
}
function setHub(t) { hubTab = t; SFX.click(); renderHub(); $('#screen').scrollTop = 0; }
function setSpeed(v) { DAY = v; SFX.click(); renderHub(); }

/* ================= Pesanan ================= */
function genItems() {
  const pl = UP().filter(p => avail(p.id) > 0);
  if (!pl.length) return null;
  const w = pl.map(p => Math.pow(p.base / S.price[p.id], 2) * p.pop * (S.svc.cicilan && p.base >= 1000 ? 1.3 : 1));
  let r = Math.random() * w.reduce((a, b) => a + b, 0), p = pl[0];
  for (let i = 0; i < pl.length; i++) { r -= w[i]; if (r <= 0) { p = pl[i]; break; } }
  const items = [{pid:p.id, q:p.size === 'kecil' && Math.random() < 0.25 && avail(p.id) >= 2 ? 2 : 1}];
  if (S.lv >= 1 && p.size === 'kecil' && Math.random() < 0.15) {
    const o2 = pl.filter(x => x.id !== p.id && x.size === 'kecil' && avail(x.id) > 0);
    if (o2.length) items.push({pid:pick(o2).id, q:1});
  }
  return items;
}
function addServices(o) {
  if (o.free) return;
  const elig = o.items.filter(i => PID[i.pid].cat !== 'Rumah tangga');
  if (S.svc.prot && feat('prot') && elig.length && Math.random() < 0.35) {
    o.prem = Math.max(5, elig.reduce((a, i) => a + i.u * i.q, 0) * PROT_RATE); o.prot = true; S.stat.prot++;
  }
  const inst = o.items.filter(i => PID[i.pid].instal);
  if (inst.length && feat('instal') && S.svc.instal && (inst.some(i => PID[i.pid].instalWajib) || Math.random() < 0.4)) {
    o.svc = 'instal'; o.svcFee = inst.reduce((a, i) => a + PID[i.pid].instal * i.q, 0); o.svcPid = inst[0].pid;
  }
  const rk = o.items.filter(i => PID[i.pid].rakit);
  if (!o.svc && rk.length && feat('rakit') && S.svc.rakit && Math.random() < 0.45) {
    o.svc = 'rakit'; o.svcFee = rk.reduce((a, i) => a + PID[i.pid].rakit * i.q, 0); o.svcPid = rk[0].pid;
  }
  if (S.svc.cicilan && feat('cicilan') && o.price >= 1000) o.cic = Math.random() < 0.5;
}
function newOrder(opt) {
  opt = opt || {};
  const items = opt.items || genItems();
  if (!items || (!opt.free && items.some(i => avail(i.pid) < i.q))) return null;
  if (items.some(i => PID[i.pid].instalWajib) && !(S.svc.instal && feat('instal'))) return null; /* AC hanya dijual kalau jasa instal aktif */
  if (!opt.force) {
    const ratio = items.reduce((a, i) => a + S.price[i.pid] / PID[i.pid].base, 0) / items.length;
    if (Math.random() > clamp(2.1 - 1.15 * ratio, 0.15, 1)) return null;
  }
  items.forEach(i => i.u = opt.free ? 0 : S.price[i.pid]);
  const gross = items.reduce((a, i) => a + i.u * i.q, 0);
  const disc = opt.disc || 0;
  const placed = opt.night ? (S.day - 1) * 1440 + Math.floor(rnd(1110, 1380)) : nowAbs();
  const pm = placed % 1440, pd = Math.floor(placed / 1440);
  const big = items.some(i => PID[i.pid].size === 'besar');
  const dueDay = opt.night ? S.day : (pm < 720 ? pd : pd + 1) + (big ? 1 : 0);
  const o = {id:S.nid++, buyer:opt.buyer || pick(NAMES), items, price:Math.max(0, Math.round((gross - disc) * 10) / 10), disc, placed, due:dueDay * 1440 + CUTOFF,
             status:'baru', pph:!S.taxDoc && !opt.free, xtra:S.xtra && !opt.free, free:!!opt.free};
  addServices(o);
  S.orders.push(o);
  S.stat.totalOrd++; S.td.ordIn++;
  pushLog('ord', false);
  if (S.phase === 'jual') {
    toast('🛒 Pesanan baru #' + o.id + ' ' + o.buyer + ': ' + itemsTxt(items) + (o.prot ? ' + 🛡️' : '') + (o.svc ? ' + 🔧' + (o.svc === 'instal' ? 'instal' : 'rakit') : ''));
    SFX.coin(); fx('🛒 pesanan baru', '#f97316');
  }
  if (S.orders.length > 160) S.orders = S.orders.filter(x => !(x.status === 'selesai' || x.status === 'batal') || x.id > S.nid - 120);
  return o;
}
function tagsOf(o) {
  const sz = sizeOf(o);
  return (sz !== 'kecil' ? '<span class="tg">' + (sz === 'besar' ? '🚚 kargo' : '📦 sedang') + '</span>' : '') + (o.prot ? '<span class="tg pr">🛡️ proteksi</span>' : '') +
    (o.svc ? '<span class="tg sv">🔧 ' + (o.svc === 'instal' ? 'instal' : 'rakit') + ' ' + rp(o.svcFee) + '</span>' : '') + (o.cic ? '<span class="tg">💳 cicilan</span>' : '');
}
function dueTxt(o) {
  if (o.status === 'dikirim') return '🚚 tiba ±' + dateTxt(o.arriveDay);
  if (o.status === 'pasang') return '🔧 nunggu ' + (o.svc === 'instal' ? 'instalasi' : 'dirakit');
  if (o.status === 'selesai') return o.refund ? '↩️ direfund' : o.claim ? '🛡️ klaim proteksi' : '✅ selesai';
  if (o.status === 'batal') return '❌ ' + (o.why || 'batal');
  const d = Math.floor(o.due / 1440);
  if (nowAbs() > o.due) return '<span class="late">⚠️ TELAT, kirim secepatnya</span>';
  return '<span class="' + (d <= S.day ? 'urg' : '') + '">⏰ kirim ' + (d === S.day ? 'hari ini' : d === S.day + 1 ? 'besok' : dateTxt(d)) + ' ' + hhmm(o.due % 1440) + '</span>';
}
function orderRow(o, act) {
  return '<div class="prow ordrow"><div class="n"><b>#' + o.id + ' ' + o.buyer + '</b>' + (o.free ? ' <small>(kirim pengganti)</small>' : '') + '<br>' + itemsTxt(o.items) +
    '<br>' + tagsOf(o) + '<small>' + (o.price ? rp(o.price) : 'gratis') + ' · ' + dueTxt(o) + '</small></div>' + (act || '') + '</div>';
}
function ordersHTML() {
  const tabs = [['baru','Perlu dikemas'], ['siap','Siap kirim'], ['dikirim','Dikirim'], ['pasang','Rakit/instal'], ['selesai','Selesai'], ['batal','Batal']];
  const list = byStatus(padSub).sort((a, b) => padSub === 'selesai' || padSub === 'batal' ? b.id - a.id : a.due - b.due).slice(0, 25);
  return '<div class="tabs sm">' + tabs.map(t => '<button class="' + (padSub === t[0] ? 'on' : '') + '" onclick="setSub(\'' + t[0] + '\')">' + t[1] + ' <b>' + byStatus(t[0]).length + '</b></button>').join('') + '</div>' +
    (list.length ? list.map(o => orderRow(o, padSub === 'baru' ? '<button class="cxl" onclick="sellerCancel(' + o.id + ')">Batalkan</button>' : '')).join('') : '<div class="empty">Kosong.</div>') +
    '<p class="mute">' + (padSub === 'baru' ? 'Ambil barang di rak/gudang, lalu packing di meja. Batalkan cuma kalau stok benar-benar habis (+2 poin penalti).' : padSub === 'siap' ? 'Paket kecil & sedang: agen atau kurir pickup. Barang besar: truk kargo (11:00 & 14:30).' : padSub === 'dikirim' ? 'Dana cair otomatis setelah paket sampai dan pembeli konfirmasi.' : padSub === 'pasang' ? 'Datangi rumah pembeli sesuai jadwal (ikuti panah), lalu rakit/pasang.' : '') + '</p>';
}
function setSub(s) { padSub = s; SFX.click(); renderPad(); }
function sellerCancel(id) {
  const o = orderById(id);
  if (!o || o.status !== 'baru') return;
  cancelOrder(o, 'Dibatalkan penjual (stok habis)', false);
  refresh(); renderOrds();
}
function renderOrds() {
  const el = $('#ords');
  if (!el || !S) return;
  const b = byStatus('baru').sort((a, c) => a.due - c.due);
  $('#ordsN').textContent = b.length + todayJobs().length;
  el.innerHTML = '<div class="mute" style="margin:0 0 6px">Perlu dikemas (urut batas kirim)</div>' +
    (b.length ? b.slice(0, 8).map(o => '<div class="ord"><b>#' + o.id + ' ' + o.buyer + '</b>: ' + itemsTxt(o.items) + '<br>' + tagsOf(o) + '<small>' + dueTxt(o) + '</small></div>').join('') : '<div class="ord">Belum ada. Cek chat di HP.</div>') +
    (S.outbox.length ? '<div class="ord">📦 ' + S.outbox.length + ' paket siap kirim di rak kirim</div>' : '') +
    todayJobs().map(j => { const o = orderById(j.oid); return '<div class="ord job">🔧 ' + (j.type === 'instal' ? 'Instal' : 'Rakit') + ' ' + itemsTxt(o.items) + ' · rumah ' + o.buyer + ' (09:00–16:00)</div>'; }).join('');
  updateAct();
}

/* ================= Siang: dunia 3D ================= */
function startDay() {
  SFX.click();
  S.phase = 'jual';
  S.t = 0; S.chats = [];
  if (S.ads) pay(ADS_COST);
  S.pl = {x:15, z:-2.2, a:Math.PI, tx:null, tz:null, ph:0, mv:false};
  S.carry = {}; S.hand = []; S.couriers = []; S.ci = 0; S.agenWait = 0;
  S.queue = 1 + Math.floor(Math.random() * 3) + (S.ev === 'kurir' ? 2 : 0); S.queueT = 8;
  S.liveUsed = false; S.agenWarned = false;
  S.walk = null; S.walkT = rnd(15, 30) * DAY / 240; S.catT = -99;
  near = null;
  const L = LV[S.lv], base = rnd(L.orders[0], L.orders[1] + 0.99) * demandMult();
  const nDirect = S.day === 1 ? 1 : Math.round(base * 0.45), nChat = S.day === 1 ? 1 : Math.round(base * 0.45);
  S.sched = [];
  for (let i = 0; i < nDirect; i++) S.sched.push({k:'order', at:S.day === 1 ? 0.3 * DAY : rnd(0.03, 0.82) * DAY});
  for (let i = 0; i < nChat; i++) S.sched.push({k:'chat', at:S.day === 1 ? 6 : rnd(0.02, 0.85) * DAY});
  S.pend.forEach(p => S.sched.push({k:'pend', p, at:p.at}));
  S.pend = [];
  S.sched.sort((a, b) => a.at - b.at);
  S.boost = 0;
  const late = S.ev === 'kurir' ? 0.06 : 0, at = m => ((m - 480) / 540 + late) * DAY;
  S.csched = [];
  if (feat('kargo')) S.csched.push({t:at(660), k:'truk'}, {t:at(870), k:'truk'});
  if (pickupOn()) S.csched.push({t:at(780), k:'motor'}, {t:at(930), k:'motor'});
  S.csched.sort((a, b) => a.t - b.t);
  $('#screen').hidden = true;
  $('#play').hidden = false;
  $('#ords').hidden = innerWidth < 700;
  startWorld();
  renderOrds();
  hud();
  clearInterval(timer);
  timer = setInterval(tick, 100);
}
function toggleOrds() { const o = $('#ords'); o.hidden = !o.hidden; SFX.click(); }

const ST_BASE = {
  rak:{x:5.5, z:-4.4, l:'🗄️ Rak & gudang'},
  meja:{x:12.5, z:-3.1, l:'🧰 Meja packing'},
  kasir:{x:19.5, z:-1.5, l:'🏪 Etalase'},
  outbox:{x:26, z:-4.4, l:'📦 Rak kirim'},
  bapak:{x:2, z:2.8, l:'👴 Pak Darto', r:1.7},
  agen:{x:66.2, z:1.3, l:'🏤 Agen ekspedisi', r:2.8}
};
function stations() {
  const o = Object.assign({}, ST_BASE);
  if (!feat('walk')) delete o.kasir;
  if (pickupOn() || feat('kargo')) o.kurir = {x:34.5, z:2.2, l:feat('kargo') ? '🚚 Zona kurir & kargo' : '🛵 Kurir pickup', r:2.6};
  todayJobs().forEach(j => { const h = HOUSES[j.house], od = orderById(j.oid); o['job' + j.id] = {x:h.x, z:h.z, l:'🔧 ' + (j.type === 'instal' ? 'Instal' : 'Rakit') + ' ' + PID[od.svcPid].e + ' · ' + od.buyer, r:2.4, job:j.id}; });
  const c = R3().catPos && R3().catPos();
  if (c) o.kucing = {x:c.x, z:c.z, l:'🐱', r:1.5, small:true};
  return o;
}
function startWorld() { worldOn = true; if (R3().play) R3().play(); }
function stopWorld() { worldOn = false; keys.w = keys.a = keys.s = keys.d = false; }

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (['arrowleft','arrowright','arrowup','arrowdown','a','d','w','s'].includes(k)) { keys[k] = true; if (worldOn) e.preventDefault(); }
  if (!worldOn || !S) return;
  if (k === 'escape') { if (padOpen) closePad(); else if (rakOpen) closeRak(); else if (packOpen) closePack(); else if (rakitOpen) closeRakit(); return; }
  if (blocked()) return;
  if (k === 'e' || k === ' ' || k === 'enter') { doAct(); e.preventDefault(); }
  if (k === 'q' || k === 'tab') { openPad(); e.preventDefault(); }
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
(function setupJoy() {
  const base = $('#joy'), knob = $('#knob');
  let id = null;
  const set = e => {
    const r = base.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, Rr = r.width / 2 - 10;
    let dx = e.clientX - cx, dy = e.clientY - cy;
    const l = Math.hypot(dx, dy);
    if (l > Rr) { dx = dx / l * Rr; dy = dy / l * Rr; }
    joy.x = dx / Rr; joy.y = dy / Rr;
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
  const list = feat('upgrade') ? SOLIDS.concat([SHOWROOM]) : SOLIDS;
  for (const b of list) {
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
function worldStep(dt) {
  if (!S || S.phase !== 'jual' || !worldOn) return;
  const pl = S.pl;
  let mx = 0, mz = 0;
  if (!blocked()) {
    let ix = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0) + joy.x;
    let iy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0) + joy.y;
    const l = Math.hypot(ix, iy);
    if (l > 0.12) {
      if (l > 1) { ix /= l; iy /= l; }
      const yw = R3().camYaw || 0, c = Math.cos(yw), s = Math.sin(yw);
      mx = c * ix + s * iy; mz = -s * ix + c * iy;
      pl.tx = null;
    } else if (pl.tx !== null) {
      const dx = pl.tx - pl.x, dz = pl.tz - pl.z, d = Math.hypot(dx, dz);
      if (d > 0.2) { const s = Math.min(1, d / (SPD * dt + 1e-6)); mx = dx / d * s; mz = dz / d * s; } else pl.tx = null;
    }
  }
  const heavy = carrySlots() >= 4 || handSlots(S.hand) >= 3;
  const sp = SPD * (u('sandal') ? 1.2 : 1) * (S.energy < 15 ? 0.8 : 1) * (heavy ? 0.85 : 1);
  const ox = pl.x, oz = pl.z;
  pl.x += mx * sp * dt; pl.z += mz * sp * dt;
  collide(pl);
  const moved = Math.hypot(pl.x - ox, pl.z - oz);
  if (pl.tx !== null && (mx || mz) && moved < sp * dt * 0.15) pl.tx = null;
  pl.mv = moved > sp * dt * 0.2;
  if (pl.mv) {
    pl.a = Math.atan2(pl.x - ox, pl.z - oz);
    pl.ph += moved * 1.7;
    stepT -= dt;
    if (stepT <= 0) { stepT = 0.28; SFX.step(); }
  }
  let best = null, bd = 1e9;
  const st = stations();
  for (const k in st) {
    const d = Math.hypot(st[k].x - pl.x, st[k].z - pl.z) / (st[k].r || 2.1);
    if (d < 1 && d < bd) { bd = d; best = k; }
  }
  if (best !== near) { near = best; if (near) SFX.click(); updateAct(); }
}

/* ----- tombol aksi & petunjuk ----- */
function lacking(o) {
  const out = [];
  o.items.forEach(i => {
    const have = (S.carry[i.pid] || 0) + (pk && pk.oid === o.id ? (pk.box[i.pid] || 0) : 0);
    if (have < i.q) out.push((i.q - have) + '× ' + PID[i.pid].e + ' ' + PID[i.pid].n);
  });
  return out;
}
const firstBaru = () => byStatus('baru').sort((a, b) => a.due - b.due)[0];
const shippableAgen = () => S.outbox.filter(id => { const o = orderById(id); return o && sizeOf(o) !== 'besar'; });
function hintTarget() {
  const closedA = S.t >= DAY * AGEN_CLOSE, cm = clockMin();
  if (S.hand.length && !closedA) return 'agen';
  if (S.walk && S.walk.st === 'wait') return 'kasir';
  if (S.outbox.length && S.couriers.length) return 'kurir';
  if (shippableAgen().length && !closedA) return 'outbox';
  const j = todayJobs()[0];
  if (j && cm >= j.from && cm <= j.to) return 'job' + j.id;
  const o = firstBaru();
  if (o) return lacking(o).length ? 'rak' : 'meja';
  return null;
}
function nextHint() {
  const closedA = S.t >= DAY * AGEN_CLOSE;
  if (S.hand.length) return closedA ? 'Agen sudah tutup. Paket di tangan balik ke rak kirim, kirim besok pagi.' : 'Bawa ' + S.hand.length + ' paket ke AGEN EKSPEDISI di ujung jalan, lalu antri. Tutup 16:30!';
  if (S.walk && S.walk.st === 'wait') return '🧍 ' + S.walk.name + ' nunggu di ETALASE, mau beli ' + PID[S.walk.pid].e + '. Layani dari dalam kios.';
  if (S.outbox.length && S.couriers.length) return (S.couriers[0].k === 'truk' ? '🚚 Truk kargo' : '🛵 Kurir pickup') + ' sudah datang. Serahkan paket di ZONA KURIR.';
  const big = S.outbox.length - shippableAgen().length;
  if (shippableAgen().length && !closedA) return 'Ada ' + shippableAgen().length + ' paket siap kirim. Ambil di RAK KIRIM, antar ke agen' + (pickupOn() ? ' (atau tunggu kurir pickup 13:00 / 15:30)' : '') + '.' + (big ? ' Barang besar nunggu truk kargo.' : '');
  const j = todayJobs()[0];
  if (j) { const o = orderById(j.oid); return '🔧 Jadwal ' + (j.type === 'instal' ? 'instal' : 'rakit') + ' ' + PID[o.svcPid].e + ' di rumah ' + o.buyer + ' (09:00–16:00). Ikuti panah, lalu tekan aksi.'; }
  const o = firstBaru();
  if (o) {
    const l = lacking(o);
    if (l.length) return 'Pesanan #' + o.id + ' ' + o.buyer + ': ambil ' + l.join(', ') + ' di RAK & GUDANG.';
    return 'Barang #' + o.id + ' lengkap. Ke MEJA PACKING: masukkan, pilih kemasan, tempel resi.';
  }
  if (big) return 'Ada ' + big + ' barang besar siap kirim. Truk kargo datang jam 11:00 dan 14:30 ke zona kurir.';
  if (S.chats.length) return 'Ada chat masuk. Buka HP 📱 dan balas, biar persentase chat dibalas tetap tinggi.';
  if (closedA) return 'Agen sudah tutup. Packing pesanan yang ada buat dikirim besok pagi, balas chat, lalu istirahat.';
  return S.day === 1 ? 'Tunggu sebentar, biasanya chat atau pesanan masuk. Sambil nunggu, ngobrol sama Pak Darto.' : 'Belum ada kerjaan. Cek stok & kemasan di HP atau ngobrol sama Pak Darto.';
}
function actLabel() {
  if (!near) return null;
  if (near === 'rak') return '🗄️ Ambil barang';
  if (near === 'meja') return '🧰 Packing (' + byStatus('baru').length + ')';
  if (near === 'outbox') return '📦 Ambil paket (' + shippableAgen().length + ')';
  if (near === 'kasir') return S.walk && S.walk.st === 'wait' ? '🧍 Layani ' + S.walk.name + ' ' + PID[S.walk.pid].e : '🏪 Etalase (sepi)';
  if (near === 'kucing') return '🐱 Elus kucing';
  if (near === 'bapak') return '👴 Ngobrol';
  if (near.startsWith('job')) { const j = S.jobs.find(x => 'job' + x.id === near); return j ? '🔧 Mulai ' + (j.type === 'instal' ? 'instalasi' : 'rakit') : null; }
  if (near === 'kurir') return S.couriers.length ? (S.couriers[0].k === 'truk' ? '🚚 Muat ke truk' : '🛵 Serahkan ke kurir') + ' (' + S.outbox.length + ')' : '🛵 Kurir/truk belum datang';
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
      '<span class="carry">🎒 ' + (c || 'kosong') + ' (' + carrySlots() + '/' + CARRY() + ' slot) · 📦 ' + handSlots(S.hand) + '/' + HAND() + '</span>';
  }
}
function doAct() {
  if (!near || S.phase !== 'jual' || blocked()) return;
  SFX.click();
  if (near === 'rak') openRak();
  else if (near === 'meja') openPack();
  else if (near === 'outbox') takeOutbox();
  else if (near === 'kurir') serveCourier();
  else if (near === 'agen') startAgen();
  else if (near === 'kasir') serveWalk();
  else if (near === 'kucing') petCat();
  else if (near === 'bapak') { if (R3().say) R3().say('bapak', pick(TIPS)); }
  else if (near.startsWith('job')) startJob(+near.slice(3));
}
function takeOutbox() {
  const ok = shippableAgen();
  if (!ok.length) return toast(S.outbox.length ? 'Yang ada barang besar semua. Tunggu truk kargo di zona kurir.' : 'Belum ada paket siap kirim.');
  const ids = ok.map(orderById).sort((a, b) => a.due - b.due), took = [];
  let used = handSlots(S.hand);
  for (const o of ids) { const s = SIZE[sizeOf(o)].hand; if (used + s <= HAND()) { took.push(o.id); used += s; } }
  if (!took.length) return toast('Tanganmu penuh (paket sedang = 3 slot, maks ' + HAND() + ').');
  S.outbox = S.outbox.filter(id => !took.includes(id));
  S.hand.push(...took);
  SFX.pick();
  toast('📦 Ambil ' + took.length + ' paket (yang paling mepet duluan). Antar ke agen!');
  updateAct(); renderOrds();
}
function startAgen() {
  if (S.t >= DAY * AGEN_CLOSE) return toast('Agen sudah tutup. Kirim besok sebelum 16:30.', 'bad');
  if (!S.hand.length) return toast('Kamu belum bawa paket.');
  if (S.agenWait > 0) return;
  S.agenMax = S.agenWait = S.queue * 1.3 + 1.2 + S.hand.length * 0.5;
  toast('Antri di agen... petugas timbang & scan resi');
  updateAct();
}
function ship(o) {
  o.status = 'dikirim';
  o.shipped = nowAbs();
  o.late = o.shipped > o.due;
  o.arriveDay = S.day + (Math.random() < 0.6 ? 1 : 2) + (S.ev === 'hujan' || S.ev === 'kurir' ? 1 : 0);
  pushLog('ship', o.late);
  S.td.ship++;
  if (o.late) { S.td.late++; S.pen++; toast('⚠️ #' + o.id + ' dikirim telat (+1 poin penalti)', 'bad'); }
  return feeOf(o).net;
}
function shipMany(ids, who) {
  let net = 0, n = 0;
  ids.map(orderById).filter(Boolean).forEach((o, i) => { net += ship(o); n++; fx('📦 #' + o.id, '#2563eb', null, i * 0.18); });
  if (n) { SFX.ding(); toast('🚚 ' + n + ' paket diterima ' + who + '. ' + rp(net) + ' masuk dana tertahan sampai paket tiba.', 'good'); fx('⏳ +' + rp(net), '#16a34a', plPos(3.2), n * 0.18); }
  if (S.pen >= 10) setTimeout(() => finishGame('beku'), 600);
}
function serveCourier() {
  if (!S.couriers.length) return toast('Belum ada yang datang. ' + (feat('kargo') ? 'Truk kargo 11:00 & 14:30. ' : '') + (pickupOn() ? 'Kurir pickup 13:00 & 15:30.' : ''));
  const c = S.couriers[0], all = S.outbox.concat(S.hand);
  const ids = c.k === 'truk' ? all : all.filter(id => { const o = orderById(id); return o && sizeOf(o) !== 'besar'; });
  if (!ids.length) return toast(c.k === 'motor' ? 'Kurir motor nggak bisa bawa barang besar. Tunggu truk kargo.' : 'Belum ada paket siap kirim.');
  S.couriers.shift();
  S.outbox = S.outbox.filter(id => !ids.includes(id)); S.hand = S.hand.filter(id => !ids.includes(id));
  shipMany(ids, c.name);
  SFX.moto();
  updateAct(); renderOrds(); hud();
}
function serveWalk() {
  const w = S.walk;
  if (!w || w.st !== 'wait') return toast('Belum ada pembeli di etalase.');
  const p = PID[w.pid], pr = S.price[p.id];
  const has = (S.carry[p.id] || 0) > 0 || S.stock[p.id] > 0;
  if (!has) { w.st = 'leave'; w.t = 0; w.mood = 'sad'; toast('😞 ' + w.name + ' kecewa, ' + p.n + ' habis', 'bad'); return updateAct(); }
  if (Math.random() < clamp((pr / p.base - 1.1) * 1.4, 0, 0.6)) { w.st = 'leave'; w.t = 0; w.mood = 'sad'; toast('💸 ' + w.name + ': "Kok mahal amat?" lalu pergi', 'bad'); return updateAct(); }
  if (S.carry[p.id] > 0) S.carry[p.id]--; else S.stock[p.id]--;
  earn(pr); S.td.walk++; spend(0.4);
  w.st = 'leave'; w.t = 0; w.mood = 'happy';
  toast('🧍 ' + w.name + ' beli ' + p.e + ' tunai ' + rp(pr) + ' (tanpa potongan marketplace)', 'good');
  fx('+' + rp(pr), '#16a34a', {x:19.5, y:2.6, z:1.2});
  if (avail(p.id) < 0) toast('⚠️ Stok ' + p.n + ' sekarang kurang buat pesanan online!', 'bad');
  updateAct(); hud();
}
function petCat() {
  if (S.t < S.catT) { SFX.meow(); return toast('🐱 Kucingnya lagi males dielus. Nanti lagi ya.'); }
  S.catT = S.t + 25 * DAY / 240;
  S.energy = clamp(S.energy + 4, 0, 100);
  const c = R3().catPos && R3().catPos();
  fx('💕', '#ec4899', c ? {x:c.x, y:1.2, z:c.z} : null);
  SFX.meow(); toast('🐱 Meong~ Energi +4%', 'good');
  if (R3().catPet) R3().catPet();
  hud();
}

/* ================= Jasa rakit / instalasi (mini-game) ================= */
function startJob(id) {
  const j = S.jobs.find(x => x.id === id && x.st === 'jadwal');
  if (!j) return;
  const cm = clockMin();
  if (cm < j.from) return toast('Pembeli minta datang mulai ' + hhmm(j.from) + '.');
  if (cm > j.to) return toast('Lewat jam janji. Coba besok (rating bisa turun).', 'bad');
  if (j.type === 'instal' && !u('perkakas')) return toast('🔌 Butuh Perkakas teknisi (bor, pompa vakum). Beli di Upgrade.', 'bad');
  const o = orderById(j.oid), pid = o.svcPid, steps = STEPS[pid] || STEPS.raksusun;
  rk = {j, o, pid, steps, done:0, miss:0, order:steps.map((s, i) => i).sort(() => Math.random() - 0.5), forgive:u('obeng') ? 1 : 0};
  rakitOpen = true;
  renderRakit();
}
function renderRakit() {
  const m = $('#modal');
  m.hidden = false;
  const p = PID[rk.pid], title = (rk.j.type === 'instal' ? '🔌 Instalasi ' : '🔧 Rakit ') + p.n;
  m.innerHTML = '<div class="sheet"><h3>' + title + '</h3><p class="mute">Rumah ' + rk.o.buyer + ' · ongkos ' + rp(rk.o.svcFee) + '. Tap langkah sesuai urutan yang benar. Salah urutan bikin pembeli ragu, salah 3× bisa bikin barang lecet.</p>' +
    '<div class="rksteps">' + rk.steps.map((s, i) => '<div class="' + (i < rk.done ? 'ok' : i === rk.done ? 'now' : '') + '">' + (i < rk.done ? '✅ ' + s : i === rk.done ? '👉 Langkah ' + (i + 1) + ': ?' : '⬜ Langkah ' + (i + 1)) + '</div>').join('') + '</div>' +
    '<div class="mute">Pilih langkah berikutnya:</div><div class="rkopts">' + rk.order.filter(i => i >= rk.done).map(i => '<button onclick="rakitTap(' + i + ')">' + rk.steps[i] + '</button>').join('') + '</div>' +
    '<p class="hint">Salah langkah: ' + rk.miss + (rk.forgive ? ' · obeng listrik: 1 kesalahan dimaafkan' : '') + '</p>' +
    '<div class="row"><button class="ghost" onclick="closeRakit()">Nanti dulu</button></div></div>';
}
function rakitTap(i) {
  if (!rk) return;
  if (i === rk.done) { rk.done++; SFX.pick(); fx('🔩', '#2563eb', plPos(2.6)); }
  else { if (rk.forgive) { rk.forgive--; toast('🪛 Hampir salah, untung pakai obeng listrik'); } else { rk.miss++; SFX.bad(); } }
  if (rk.done >= rk.steps.length) return finishRakit();
  renderRakit();
}
function finishRakit() {
  const {j, o, miss} = rk;
  j.st = 'selesai';
  o.svcDone = true;
  let J = o.judge || judge(o);
  if (miss >= 3 && Math.random() < 0.6) { J.r = Math.min(J.r, 3); J.why = 'Barang lecet waktu dirakit, teknisinya kurang teliti.'; pay(o.price * 0.08); toast('😬 Ada yang lecet. Kasih kompensasi ' + rp(o.price * 0.08), 'bad'); }
  else if (miss === 0) { J.r = Math.max(J.r, 5); J.why = (j.type === 'instal' ? 'Instalasinya rapi & cepat' : 'Dirakit rapi, teknisinya ramah') + ' 👍'; }
  else if (miss <= 2) { J.why = J.why + ' Rakitnya agak lama sih.'; }
  o.judge = J;
  const net = complete(o, J);
  S.stat.rakit++; S.td.jasa += o.svcFee || 0;
  spend(4);
  rk = null; closeModal();
  SFX.win();
  toast('🔧 ' + (j.type === 'instal' ? 'Instalasi' : 'Rakit') + ' selesai! Dana ' + rp(net) + ' cair ke Saldo Penjual', 'good');
  fx('⭐ +' + rp(o.svcFee), '#16a34a');
  if (R3().jobDone) R3().jobDone(j.house, o.svcPid);
  renderOrds(); hud();
}
function closeRakit() { rk = null; closeModal(); updateAct(); }
function settleJobs() {
  todayJobs().forEach(j => {
    const o = orderById(j.oid);
    if (S.svc.teknisi && feat('teknisi') && (j.type !== 'instal' || u('perkakas'))) {
      j.st = 'selesai'; o.svcDone = true; const J = o.judge || judge(o); J.why = 'Teknisinya datang tepat waktu, rapi.'; complete(o, J); S.stat.rakit++; S.td.jasa += o.svcFee || 0; S.td.teknisi = true;
      return;
    }
    j.tries++;
    if (j.tries < 2) { j.day = S.day + 1; S.pen++; o.rude = true; toast('🔧 Kamu nggak datang ke rumah ' + o.buyer + '. Dijadwal ulang besok (+1 poin penalti)', 'bad'); }
    else { j.st = 'gagal'; o.svcFee = 0; const J = o.judge || judge(o); J.r = 2; J.why = 'Jasa rakit nggak pernah datang, akhirnya rakit sendiri.'; complete(o, J); toast('🔧 Jasa ' + o.buyer + ' dibatalkan, ongkos dikembalikan', 'bad'); }
  });
  if (S.td.teknisi) { pay(TEKNISI_WAGE); toast('👷 Teknisi menyelesaikan jadwal hari ini (gaji ' + rp(TEKNISI_WAGE) + ')', 'good'); }
}

/* ================= HP ================= */
const APPS = [
  ['chat', '💬', 'Chat', () => S.chats.length],
  ['pesanan', '📋', 'Pesanan', () => byStatus('baru').length],
  ['kulakan', '🛒', 'Kulakan'],
  ['kemasan', '📦', 'Kemasan', () => Object.keys(S.sup).some(k => (!SUP[k].lv || S.lv >= SUP[k].lv) && S.sup[k] < 4) ? '!' : 0],
  ['harga', '🏷️', 'Harga'],
  ['keuangan', '💳', 'Keuangan', () => S.saldo > 0 ? '!' : 0],
  ['pajak', '🧾', 'Pajak', () => S.taxDoc ? 0 : '!'],
  ['layanan', '🛠️', 'Layanan', null, 'prot'],
  ['performa', '📈', 'Level'],
  ['upgrade', '🔧', 'Upgrade', null, 'upgrade'],
  ['live', '🔴', 'Live', null, 'live']
];
function openPad() { if (!S || S.phase !== 'jual' || blocked()) return; SFX.click(); padOpen = true; padTab = 'home'; renderPad(); }
function renderPad() {
  const m = $('#modal');
  m.hidden = false;
  let body, title = '';
  if (padTab === 'home') {
    body = '<div class="phome"><div class="pclock">' + clockTxt() + '</div><div class="pdate">' + dateTxt(S.day, true) + '</div><div class="pbal">' + rp(S.money) + ' <small>rekening</small></div></div>' +
      '<div class="apps">' + APPS.map(a => {
        const lk = a[4] && !feat(a[4]), b = a[3] && a[3]();
        return '<button class="' + (lk ? 'lk' : '') + '" onclick="setPad(\'' + a[0] + '\')"><span class="ic">' + (lk ? '🔒' : a[1]) + (b ? '<b>' + b + '</b>' : '') + '</span>' + a[2] + '</button>';
      }).join('') + '</div>';
  } else {
    title = APPS.find(a => a[0] === padTab)[2];
    const B = {chat:chatsHTML, pesanan:ordersHTML, kulakan:bodyKulakan, kemasan:bodyKemasan, harga:bodyHarga, keuangan:bodyKeuangan, pajak:bodyPajak, layanan:bodyLayanan, performa:bodyPerforma, upgrade:bodyUpgrade, live:liveHTML};
    body = B[padTab]();
  }
  const keep = $('#padBody') ? $('#padBody').scrollTop : 0;
  m.innerHTML = '<div class="sheet"><div class="phone"><div class="pbar"><span>' + clockTxt() + '</span><span>Tokoku Seller 📶 🔋</span></div>' +
    '<div class="ptitle">' + (padTab === 'home' ? '<b>' + STORE + '</b>' : '<button class="back" onclick="setPad(\'home\')">‹ Beranda</button><b>' + title + '</b>') + '</div>' +
    '<div id="padBody" class="pbody">' + body + '</div></div>' +
    '<button class="big" onclick="closePad()">Simpan HP</button></div>';
  if (padTab !== 'home') $('#padBody').scrollTop = keep;
}
function setPad(t) {
  const a = APPS.find(x => x[0] === t);
  if (a && a[4] && !feat(a[4])) { SFX.bad(); return toast('🔒 Terbuka di Level ' + (FEAT[a[4]] + 1)); }
  padTab = t; if (t === 'pesanan') padSub = 'baru'; SFX.click(); renderPad();
  const pb = $('#padBody'); if (pb) pb.scrollTop = 0;
}
function closePad() { if (live) return toast('Selesaikan live dulu!'); closeModal(); updateAct(); }

const TYPE = {tanya:'Tanya produk', nego:'Nego harga', grosir:'Reseller', status:'Pesanan belum dikirim', lacak:'Lacak paket', komplain:'Komplain', retur:'Ajukan retur'};
function chatsHTML() {
  return S.chats.length ? S.chats.map(c =>
    '<div class="card"><div class="who">' + c.name + ' · ' + TYPE[c.type] + (c.oid ? ' · #' + c.oid : '') + '</div>' +
    '<div class="msg">' + msg(c) + '</div>' +
    '<div class="pat"><i id="pat' + c.id + '" style="width:' + Math.max(0, c.pat) + '%"></i></div>' +
    '<div class="opts">' + choices(c).map((o, i) => '<button onclick="ch(' + c.id + ',' + i + ')">' + o.t + '</button>').join('') + '</div></div>'
  ).join('') : '<div class="empty">Belum ada chat masuk.</div>';
}
function bars() {
  S.chats.forEach(c => {
    const el = $('#pat' + c.id);
    if (el) { el.style.width = Math.max(0, c.pat) + '%'; el.style.background = c.pat < 30 ? 'var(--bad)' : c.pat < 60 ? '#f59e0b' : 'var(--good)'; }
  });
}
function spawnChat(type, extra) {
  if (S.chats.length >= MAXCHAT) return false;
  let items = null;
  if (type === 'tanya' || type === 'nego') { items = genItems(); if (!items) return true; }
  if (type === 'grosir') { const pl = UP().filter(p => p.size !== 'besar'); const p = pick(pl); items = [{pid:p.id, q:5 + Math.floor(Math.random() * 6)}]; }
  const c = Object.assign({id:S.nid++, type, items, name:pick(NAMES), pat:100, rate:100 / (type === 'komplain' ? 70 : 50)}, extra || {});
  if (c.oid) { const o = orderById(c.oid); if (o) c.name = o.buyer; }
  S.chats.push(c);
  S.td.chatIn++;
  SFX.ding(); fx('💬', '#2563eb', plPos(3.1));
  return true;
}
function pickChatType() {
  const w = {tanya:0.6, nego:feat('nego') ? 0.3 : 0, grosir:feat('grosir') ? 0.1 : 0};
  if (S.ev === 'harbolnas' || S.ev === 'kembar') w.nego *= 1.6;
  let r = Math.random() * (w.tanya + w.nego + w.grosir);
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'tanya';
}
function stockLine(c) { return c.items ? c.items.map(i => PID[i.pid].e + ' stok ' + Math.max(0, avail(i.pid))).join(', ') : ''; }
function msg(c) {
  const it = c.items ? itemsTxt(c.items) : '';
  const o = c.oid ? orderById(c.oid) : null;
  const big = c.items && c.items.some(i => PID[i.pid].rakit || PID[i.pid].instal);
  if (c.type === 'tanya') return 'Kak, ' + it + ' ready?' + (big ? (feat('rakit') ? ' Bisa sekalian dirakit/dipasang nggak?' : ' Ada jasa rakitnya nggak?') : ' Kalau checkout sekarang dikirim hari ini?') + '<br><small>(' + stockLine(c) + ')</small>';
  if (c.type === 'nego') return 'Kak, ' + it + ' bisa kurang nggak? Aku langganan nih 🙏<br><small>(' + stockLine(c) + ' · total ' + rp(c.items.reduce((a, i) => a + S.price[i.pid] * i.q, 0)) + ')</small>';
  if (c.type === 'grosir') return 'Kak, aku reseller. Mau ambil ' + it + ' buat dijual lagi, harga grosir berapa?<br><small>(' + stockLine(c) + ')</small>';
  if (c.type === 'status') return 'Kak, pesananku #' + c.oid + ' kok belum dikirim ya? Statusnya masih dikemas terus 😕';
  if (c.type === 'lacak') return 'Kak paketku #' + c.oid + ' udah sampai mana? Di aplikasi belum gerak dari kemarin.';
  if (c.type === 'komplain') return 'Kak, paket #' + c.oid + ' sampai tapi ' + (o ? itemsTxt(o.items) : 'barangnya') + ' RUSAK 😭 (kirim foto & video unboxing)';
  return 'Kak aku mau retur, barangnya nggak cocok sama ruangan. Udah kubuka sih 📸';
}
function chatOrder(c, disc, chance) {
  if (Math.random() > chance) return toast(c.name + ': "Oke kak, nanti dulu deh" (nggak jadi checkout)');
  const its = c.items.filter(i => avail(i.pid) >= i.q).map(i => ({pid:i.pid, q:i.q}));
  if (!its.length) return toast(c.name + ': "Lho stoknya habis di aplikasi kak"');
  newOrder({items:its, disc, buyer:c.name, force:true});
}
function choices(c) {
  const tot = c.items ? c.items.reduce((a, i) => a + S.price[i.pid] * i.q, 0) : 0;
  const o = c.oid ? orderById(c.oid) : null;
  if (c.type === 'tanya') {
    const svcOk = c.items.some(i => (PID[i.pid].rakit && feat('rakit') && S.svc.rakit) || (PID[i.pid].instal && feat('instal') && S.svc.instal));
    return [
      {t:svcOk ? 'Ready kak! Bisa sekalian pesan jasa rakit/pasang di checkout 🔧' : 'Ready kak! Order sebelum jam 12 dikirim hari ini 😊', f:() => chatOrder(c, 0, svcOk ? 0.92 : 0.85)},
      {t:'Ready, silakan checkout', f:() => chatOrder(c, 0, 0.65)},
      {t:'Kosong kak, maaf 🙏', f:() => toast(c.name + ' cari di toko lain')}
    ];
  }
  if (c.type === 'nego') {
    const d1 = Math.max(1, Math.round(tot * 0.04)), d2 = Math.max(2, Math.round(tot * 0.1));
    return [
      {t:'Pakai voucher toko ' + rp(d1) + ' ya kak', f:() => chatOrder(c, d1, 0.7)},
      {t:'Boleh, potong ' + rp(d2), f:() => chatOrder(c, d2, 1)},
      {t:'Maaf kak harga sudah pas 🙏', f:() => chatOrder(c, 0, 0.35)}
    ];
  }
  if (c.type === 'grosir') return [
    {t:'Harga reseller −10%', f:() => chatOrder(c, tot * 0.1, 0.7)},
    {t:'Khusus kakak −20%', f:() => chatOrder(c, tot * 0.2, 1)},
    {t:'Harga normal ya kak', f:() => chatOrder(c, 0, 0.2)}
  ];
  if (c.type === 'status') return [
    {t:'Maaf kak, hari ini pasti dikirim 🙏', f:() => {}},
    {t:'Sabar dong kak, antri', f:() => { if (o) o.rude = true; toast(c.name + ' kesel dibalas ketus'); }}
  ];
  if (c.type === 'lacak') return [
    {t:'Cek resi & kirim update posisi paket 🙏', f:() => {}},
    {t:'Tanya ke kurirnya aja kak', f:() => rate(3, 'Seller-nya lempar tanggung jawab ke kurir', c.name)}
  ];
  if (c.type === 'komplain') {
    const f = o ? feeOf(o) : {net:0};
    return [
      {t:'Refund penuh (' + rp(o ? o.price : 0) + ')', f:() => { if (o) { S.saldo -= f.net; o.refund = true; } rate(4, 'Barang rusak, tapi seller tanggung jawab, refund cepat', c.name); }},
      {t:'Kirim barang pengganti', f:() => { if (o) newOrder({items:o.items.map(i => ({pid:i.pid, q:i.q})), free:true, buyer:o.buyer, force:true}); rate(5, 'Seller amanah, langsung kirim pengganti 🙏', c.name); }},
      {t:'Tolak, itu salah kurir', f:() => { rate(1, 'Barang rusak, seller lepas tangan!', c.name); S.pen++; toast('Pembeli banding ke marketplace: +1 poin penalti', 'bad'); }}
    ];
  }
  return [
    {t:u('cctv') ? 'Tunjukkan video CCTV packing, tolak sopan' : 'Minta foto, tolak dengan sopan', f:() => Math.random() < (u('cctv') ? 0.9 : 0.55) ? rate(4, 'Retur ditolak, seller-nya sopan sih', c.name) : rate(2, 'Retur ditolak, kecewa', c.name)},
    {t:'Terima retur (refund ' + rp(40) + ')', f:() => { S.saldo -= 40; rate(5, 'Retur gampang, seller baik', c.name); }},
    {t:'Balas ketus', f:() => rate(1, 'Seller-nya galak!', c.name)}
  ];
}
function ch(id, i) {
  const c = S.chats.find(x => x.id === id);
  if (!c) return;
  S.chats = S.chats.filter(x => x !== c);
  pushLog('chat', true); S.td.chatAns++;
  spend(0.6);
  choices(c)[i].f();
  hud(); renderPad(); renderOrds();
}

/* ================= Loop waktu ================= */
function tick() {
  if (S.phase !== 'jual') return;
  if (rakOpen || packOpen || rakitOpen) return; /* waktu berhenti saat di rak, meja packing, atau sedang merakit */
  const dt = 0.1;
  S.t += dt;
  spend(12 * dt / DAY);
  let changed = false;
  const slow = (u('wifi') ? 0.75 : 1) * (S.energy < 20 ? 1.3 : 1);
  S.chats.forEach(c => c.pat -= c.rate * slow * dt);
  S.chats.filter(c => c.pat <= 0).forEach(c => {
    S.chats = S.chats.filter(x => x !== c);
    pushLog('chat', false);
    if (c.type === 'komplain') { rate(1, 'Komplain nggak ditanggapi!', c.name); S.pen++; }
    else if (c.type === 'status' || c.type === 'lacak' || c.type === 'retur') rate(2, 'Chat nggak dibalas seller', c.name);
    toast('💬 Chat ' + c.name + ' kelamaan nggak dibalas', 'bad');
    changed = true;
  });
  let guard = 0;
  while (S.sched.length && S.sched[0].at <= S.t && guard++ < 10) {
    const e = S.sched.shift();
    if (e.k === 'order') { if (newOrder()) changed = true; }
    else if (e.k === 'chat') { if (!spawnChat(pickChatType())) S.sched.push({k:'chat', at:S.t + 8}); changed = true; }
    else if (e.k === 'pend') { if (!spawnChat(e.p.type, e.p.oid ? {oid:e.p.oid} : {})) S.sched.push({k:'pend', p:e.p, at:S.t + 8}); changed = true; }
    S.sched.sort((a, b) => a.at - b.at);
  }
  if (Math.random() < dt / 20) {
    const o = byStatus('baru').find(x => !x.asked && nowAbs() - x.placed > 180);
    if (o) { o.asked = true; spawnChat('status', {oid:o.id}); changed = true; }
  }
  const dv = S.deliv.filter(d => d.when === 'siang' && d.day === S.day && S.t >= DAY * 0.4);
  if (dv.length) {
    dv.forEach(d => S.stock[d.pid] += d.q);
    S.deliv = S.deliv.filter(d => !dv.includes(d));
    toast('⚡ Kiriman instan dari distributor sudah sampai!', 'good');
    changed = true;
  }
  if (feat('walk')) {
    const w = S.walk;
    if (!w) {
      S.walkT -= dt;
      if (S.walkT <= 0 && S.t < DAY * 0.92) {
        const pl = UP().filter(p => p.size === 'kecil' && S.stock[p.id] > 0);
        if (pl.length) S.walk = {pid:pick(pl).id, name:pick(NAMES), st:'come', t:0, pat:30, patMax:30, side:Math.random() < 0.5 ? -1 : 1, look:Math.floor(Math.random() * 4)};
        else S.walkT = 20;
      }
    } else {
      w.t += dt;
      if (w.st === 'come' && w.t >= 3.2) { w.st = 'wait'; w.t = 0; toast('🧍 ' + w.name + ' mampir ke etalase, mau beli ' + PID[w.pid].e); SFX.ding(); changed = true; }
      else if (w.st === 'wait') { w.pat -= dt * slow; if (w.pat <= 0) { w.st = 'leave'; w.t = 0; w.mood = 'sad'; toast('🧍 ' + w.name + ' pergi, kelamaan nunggu', 'bad'); changed = true; } }
      else if (w.st === 'leave' && w.t >= 4) { S.walk = null; S.walkT = rnd(40, 70) * DAY / 240; changed = true; }
    }
  }
  while (S.ci < S.csched.length && S.t >= S.csched[S.ci].t) {
    const k = S.csched[S.ci].k; S.ci++;
    if (S.couriers.length < 3) {
      S.couriers.push({id:S.nid++, name:k === 'truk' ? 'Truk Kargo ' + pick(['Sejahtera', 'Lancar Jaya', 'Barokah']) : pick(COUR), wait:k === 'truk' ? 60 : 45, k});
      toast(k === 'truk' ? '🚚 Truk kargo datang ke zona kurir' : '🛵 Kurir pickup datang, nunggu di depan kios'); SFX.moto(); changed = true;
    }
  }
  if (S.couriers.length) {
    S.couriers[0].wait -= dt;
    if (S.couriers[0].wait <= 0) { const c = S.couriers.shift(); toast((c.k === 'truk' ? '🚚 ' : '🛵 ') + c.name + ' pergi, kelamaan nunggu', 'bad'); changed = true; }
  }
  S.queueT -= dt;
  if (S.queueT <= 0) { S.queueT = 12 + Math.random() * 6; S.queue = clamp(S.queue + (Math.random() < 0.5 ? -1 : 1), 0, S.ev === 'kurir' ? 6 : 4); }
  if (S.agenWait > 0) {
    if (near === 'agen') {
      S.agenWait -= dt;
      if (S.agenWait <= 0) { S.agenWait = 0; shipMany(S.hand.splice(0), 'agen'); renderOrds(); }
      updateAct();
    } else { S.agenWait = 0; toast('Kamu keluar dari antrean.', 'bad'); updateAct(); }
  }
  if (!S.agenWarned && S.t >= DAY * (AGEN_CLOSE - 0.08)) { S.agenWarned = true; if (S.outbox.length || S.hand.length || byStatus('baru').length) toast('⏰ Agen tutup jam 16:30! Kejar yang wajib kirim hari ini.', 'bad'); }
  if (S.t >= DAY) { endDay(); return; }
  if (padOpen && !live) { if (changed) renderPad(); else if (padTab === 'chat') bars(); }
  if (changed) renderOrds();
  hud();
}

/* ================= Rak & gudang ================= */
function openRak() { rakOpen = true; renderRak(); }
function renderRak() {
  const m = $('#modal');
  m.hidden = false;
  const need = {};
  byStatus('baru').forEach(o => o.items.forEach(i => need[i.pid] = (need[i.pid] || 0) + i.q));
  const full = carrySlots();
  m.innerHTML = '<div class="sheet"><h3>🗄️ Rak & gudang</h3><p class="mute">Tap buat ambil. Barang kecil 1 slot, sedang 2 slot, besar 4 slot (maks ' + CARRY() + '). Waktu berhenti selama di sini.</p>' +
    '<div class="grid">' + UP().map(p => {
      const c = S.carry[p.id] || 0, can = S.stock[p.id] > 0 && full + SIZE[p.size].carry <= CARRY();
      return '<div class="tile ' + (c ? 'on' : '') + '"><button class="tbtn" ' + (can ? '' : 'disabled') + ' onclick="takeItem(\'' + p.id + '\')">' +
        '<span style="font-size:22px">' + p.e + '</span><br>' + p.n + '<br><small>stok ' + S.stock[p.id] + (need[p.id] ? ' · butuh ' + need[p.id] : '') + '</small>' +
        (c ? '<span class="badge">×' + c + '</span>' : '') + '</button>' +
        (c ? '<button class="minus" onclick="putItem(\'' + p.id + '\')">−</button>' : '') + '</div>';
    }).join('') + '</div>' +
    '<div class="hint" style="margin-top:14px">Dibawa: ' + full + '/' + CARRY() + ' slot</div>' +
    byStatus('baru').sort((a, b) => a.due - b.due).slice(0, 6).map(o => '<div class="ord"><b>#' + o.id + ' ' + o.buyer + '</b>: ' + itemsTxt(o.items) + ' · <small>' + dueTxt(o) + '</small></div>').join('') +
    '<button class="big" onclick="closeRak()">Selesai</button></div>';
}
function takeItem(id) { if (S.stock[id] <= 0 || carrySlots() + SIZE[PID[id].size].carry > CARRY()) return; S.stock[id]--; S.carry[id] = (S.carry[id] || 0) + 1; SFX.pick(); renderRak(); }
function putItem(id) { if (!S.carry[id]) return; S.carry[id]--; S.stock[id]++; SFX.click(); renderRak(); }
function closeRak() { closeModal(); updateAct(); }

/* ================= Packing ================= */
const needRank = o => Math.max(...o.items.map(i => PK[PID[i.pid].pk].r));
const needLab = () => u('printer') && S.ev !== 'listrik' ? 0 : 3;
const hasSup = k => Object.entries(PK[k].use).every(([s, n]) => S.sup[s] >= n);
const pkOpen = k => !PK[k].lv || S.lv >= PK[k].lv;
function openPack() { packOpen = true; pk = {oid:null, box:{}, pk:null, lab:0}; renderPack(); }
function renderPack() {
  const m = $('#modal');
  m.hidden = false;
  if (!pk.oid) {
    const list = byStatus('baru').sort((a, b) => a.due - b.due);
    m.innerHTML = '<div class="sheet"><h3>🧰 Meja packing</h3><p class="mute">Pilih pesanan (urut dari batas kirim paling mepet).</p>' +
      (list.length ? list.map(o => orderRow(o, '<button onclick="pickOrder(' + o.id + ')">Kemas</button>')).join('') : '<div class="empty">Nggak ada pesanan yang perlu dikemas.</div>') +
      '<p class="mute">Stok kemasan: ' + Object.keys(SUP).filter(k => !SUP[k].lv || S.lv >= SUP[k].lv).map(k => SUP[k].e + ' ' + S.sup[k]).join(' · ') + '</p>' +
      '<div class="row"><button class="ghost" onclick="closePack()">Tutup</button></div></div>';
    return;
  }
  const o = orderById(pk.oid);
  if (!o || o.status !== 'baru') { pk.oid = null; return renderPack(); }
  const need = needRank(o), nl = needLab();
  const boxTotal = Object.values(pk.box).reduce((a, b) => a + b, 0);
  const carried = Object.keys(S.carry).filter(k => S.carry[k] > 0);
  const ready = boxTotal && pk.pk && pk.lab >= nl;
  m.innerHTML =
    '<div class="sheet"><h3>🧰 #' + o.id + ' ' + o.buyer + '</h3>' +
    '<p><b>' + itemsTxt(o.items) + '</b> · ' + (o.price ? rp(o.price) : 'pengganti') + ' · <small>' + dueTxt(o) + '</small><br>' + tagsOf(o) + '</p>' +
    '<p class="mute">1. Masukkan barang yang kamu bawa</p>' +
    (lacking(o).length ? '<div class="banner">🗄️ Belum lengkap. Ke rak & gudang, ambil: <b>' + lacking(o).join(', ') + '</b></div>' : '') +
    (carried.length ? '<div class="grid">' + carried.map(id =>
      '<div class="tile"><button class="tbtn" onclick="toBox(\'' + id + '\')"><span style="font-size:22px">' + PID[id].e + '</span><br>' + PID[id].n + '<br><small>dibawa ×' + S.carry[id] + '</small></button></div>').join('') + '</div>'
      : '<div class="hint">Kamu nggak bawa barang. Ambil dulu dari rak.</div>') +
    '<p class="mute" style="margin-top:12px">Isi paket:</p>' +
    (boxTotal ? '<div class="grid">' + Object.keys(pk.box).filter(k => pk.box[k] > 0).map(id =>
      '<div class="tile on"><button class="tbtn" onclick="fromBox(\'' + id + '\')"><span style="font-size:22px">' + PID[id].e + '</span><br>' + PID[id].n + '<br><small>tap untuk keluarkan</small><span class="badge">×' + pk.box[id] + '</span></button></div>').join('') + '</div>'
      : '<div class="hint">Masih kosong.</div>') +
    '<p class="mute" style="margin-top:12px">2. Pilih kemasan</p>' +
    '<div class="grid3">' + Object.keys(PK).filter(pkOpen).map(k =>
      '<button class="' + (pk.pk === k ? 'on' : '') + (u('meja') && PK[k].r === need ? ' rec' : '') + '" ' + (hasSup(k) ? '' : 'disabled') + ' onclick="choosePk(\'' + k + '\')">' +
      PK[k].n + '<br><small>' + (hasSup(k) ? Object.keys(PK[k].use).map(s => SUP[s].e + S.sup[s]).join(' ') : 'stok habis') + '</small></button>').join('') + '</div>' +
    '<div class="hint">Lampu & elektronik kecil butuh bubble wrap. Furnitur cukup kardus. Kaos/gantungan cukup polymailer.' + (S.lv >= 4 ? ' TV & kulkas wajib packing kayu.' : '') + (u('meja') ? ' Garis hijau = kemasan yang pas.' : '') + '</div>' +
    '<p class="mute">3. Resi</p>' +
    (nl === 0 ? '<div class="banner">🖨️ Resi tercetak otomatis ✔</div>'
      : '<button class="act" ' + (pk.lab >= nl ? 'disabled' : '') + ' onclick="tapLabel()">' + (pk.lab >= nl ? '✔ Resi tertempel' : '✍️ Tulis & tempel resi manual (' + pk.lab + '/' + nl + ')') + '</button>') +
    '<div class="row"><button class="ghost" onclick="closePack()">Tutup</button>' +
    '<button class="go" ' + (ready ? '' : 'disabled') + ' onclick="finishPack()">Siap kirim ✔</button></div></div>';
}
function pickOrder(id) { pk.oid = id; pk.box = {}; pk.pk = null; pk.lab = 0; SFX.click(); renderPack(); }
function toBox(id) { if (!S.carry[id]) return; S.carry[id]--; pk.box[id] = (pk.box[id] || 0) + 1; SFX.pick(); renderPack(); }
function fromBox(id) { if (!pk.box[id]) return; pk.box[id]--; S.carry[id] = (S.carry[id] || 0) + 1; SFX.click(); renderPack(); }
function choosePk(k) { if (!hasSup(k)) return; pk.pk = k; SFX.click(); renderPack(); }
function tapLabel() { pk.lab++; SFX.step(); renderPack(); }
function returnBox() { Object.keys(pk.box).forEach(id => { S.carry[id] = (S.carry[id] || 0) + (pk.box[id] || 0); }); pk.box = {}; }
function closePack() { if (pk) returnBox(); closeModal(); updateAct(); }
function finishPack() {
  const o = orderById(pk.oid);
  if (!o || !pk.pk || pk.lab < needLab() || !hasSup(pk.pk)) return;
  const total = Object.values(pk.box).reduce((a, b) => a + b, 0);
  if (!total) return;
  let missing = false, wrong = false, extra = false;
  o.items.forEach(i => { if ((pk.box[i.pid] || 0) < i.q) missing = true; });
  Object.keys(pk.box).forEach(id => {
    const got = pk.box[id], want = o.items.find(i => i.pid === id);
    if (!got) return;
    if (!want) wrong = true; else if (got > want.q) extra = true;
  });
  Object.entries(PK[pk.pk].use).forEach(([s, n]) => S.sup[s] -= n);
  o.q = {missing, wrong, extra, rank:PK[pk.pk].r, need:needRank(o)};
  o.pk = pk.pk;
  o.status = 'siap';
  S.outbox.push(o.id);
  pk.box = {};
  spend(sizeOf(o) === 'besar' ? 3 : 1.5);
  closeModal();
  SFX.tape();
  toast('📦 #' + o.id + ' ' + o.buyer + ' siap kirim' + (sizeOf(o) === 'besar' ? ' (nunggu truk kargo)' : ' di rak kirim') + (missing ? ' (⚠️ isinya kurang!)' : ''));
  fx('📦 siap kirim', '#16a34a');
  const low = Object.keys(SUP).filter(k => (!SUP[k].lv || S.lv >= SUP[k].lv) && S.sup[k] <= 2);
  if (low.length) toast('⚠️ Kemasan menipis: ' + low.map(k => SUP[k].n).join(', '), 'bad');
  renderOrds(); hud();
}

/* ================= Live ================= */
function liveHTML() {
  if (!feat('live')) return lockBox(FEAT.live, 'Live jualan');
  if (live) return '<div class="lv"><span id="lvTime"></span><span id="lvCombo"></span><span id="lvEarn"></span></div>' +
    '<div class="cust" id="lvCust"><div class="want" id="lvWant"></div><div class="pat" style="margin:8px 0 0"><i id="lvPat"></i></div></div>' +
    '<div class="lgrid">' + UP().map(p => '<button onclick="liveTap(\'' + p.id + '\')">' + p.e + '</button>').join('') + '</div>' +
    '<p class="mute">Tunjukkan produk yang diminta penonton sebelum sabarnya habis. Salah tunjuk memutus combo.</p>';
  return '<div class="card"><div class="msg"><b>🔴 Live jualan</b><br>Live ' + LIVE + ' detik. Penonton yang tertarik beli lewat keranjang live, hasilnya masuk Saldo Penjual. Energi −15%, sekali per hari.</div>' +
    '<button class="act" ' + (S.energy < 15 || S.liveUsed ? 'disabled' : '') + ' onclick="startLive()">' + (S.liveUsed ? 'Sudah live hari ini' : S.energy < 15 ? 'Energi kurang' : 'Mulai live sekarang') + '</button></div>' +
    '<p class="mute">Chat pembeli tetap jalan selama live.</p>';
}
function startLive() {
  if (S.energy < 15 || S.liveUsed) return;
  S.energy -= 15; S.liveUsed = true;
  live = {t:0, combo:0, best:0, earn:0, served:0, cust:null};
  newCust(); renderPad(); liveRender();
  clearInterval(liveTimer); liveTimer = setInterval(liveTick, 100);
}
function newCust() {
  const n = 1 + Math.floor(Math.random() * 3), need = {}, pool = UP().filter(p => p.size !== 'besar');
  for (let i = 0; i < n; i++) { const p = pick(pool); if ((need[p.id] || 0) < 2) need[p.id] = (need[p.id] || 0) + 1; }
  const pm = Math.max(4, 7 - live.served * 0.1);
  live.cust = {need, got:{}, pat:pm, patMax:pm};
}
function liveRender() {
  if (!live || !$('#lvTime')) return;
  const c = live.cust, mult = live.combo >= 6 ? 1.2 : live.combo >= 3 ? 1.1 : 1;
  $('#lvTime').textContent = '⏱ ' + Math.max(0, Math.ceil(LIVE - live.t)) + 's';
  $('#lvCombo').textContent = 'Combo ' + live.combo + ' (×' + mult + ')';
  $('#lvEarn').textContent = rp(live.earn);
  const parts = [];
  P.forEach(p => { const n = c.need[p.id] || 0; for (let i = 0; i < n; i++) parts.push(i < (c.got[p.id] || 0) ? '✅' : p.e); });
  $('#lvWant').textContent = parts.join(' ');
  $('#lvPat').style.width = Math.max(0, c.pat / c.patMax * 100) + '%';
}
function liveTick() {
  if (!live) return;
  live.t += 0.1; live.cust.pat -= 0.1;
  if (live.cust.pat <= 0) { live.combo = 0; newCust(); }
  if (live.t >= LIVE) return endLive();
  liveRender();
}
function liveTap(id) {
  if (!live) return;
  const c = live.cust;
  if ((c.got[id] || 0) < (c.need[id] || 0)) {
    c.got[id] = (c.got[id] || 0) + 1; SFX.pick();
    if (P.every(p => (c.got[p.id] || 0) >= (c.need[p.id] || 0))) {
      const mult = live.combo >= 6 ? 1.2 : live.combo >= 3 ? 1.1 : 1;
      let profit = 0;
      P.forEach(p => profit += (c.need[p.id] || 0) * (S.price[p.id] - p.cost));
      live.earn += Math.round(profit * 0.25 * mult * 10) / 10;
      live.combo++; live.served++; live.best = Math.max(live.best, live.combo);
      SFX.coin(); newCust();
    }
  } else {
    live.combo = 0; SFX.bad();
    const el = $('#lvCust'); if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
  }
  liveRender();
}
function endLive() {
  clearInterval(liveTimer);
  if (!live) return;
  S.saldo += live.earn;
  toast('🔴 Live selesai: ' + live.served + ' penonton beli, +' + rp(live.earn) + ' ke Saldo Penjual', 'good');
  live = null; hud();
  if (padOpen) renderPad();
}

/* ================= Akhir hari, malam, rekap ================= */
function endDay() {
  clearInterval(timer);
  if (live) endLive();
  closeModal(); stopWorld();
  Object.keys(S.carry).forEach(id => { S.stock[id] += S.carry[id]; });
  S.carry = {};
  S.outbox.push(...S.hand); S.hand = [];
  S.chats.forEach(() => pushLog('chat', false));
  S.chats = []; S.couriers = []; S.walk = null;
  settleJobs();
  if (R3().clearJobs) R3().clearJobs();
  showNight();
}
function showNight() {
  S.phase = 'malam';
  if (!S.nightUsed || S.nightUsed.day !== S.day) S.nightUsed = {day:S.day, eat:false, konten:false};
  hud();
  const e = Math.round(S.energy), eat = u('kopi') ? 40 : 30, kb = u('ring') ? 35 : 20;
  panel(
    '<h2>🌙 Malam, ' + dateTxt(S.day, true) + '</h2>' +
    '<div class="lv"><span>Energi</span><span>' + e + '%</span></div><div class="eb"><i style="width:' + e + '%"></i></div>' +
    '<p class="mute">Energi sisa terbawa ke besok (+60% dari tidur).</p>' +
    '<div class="opts">' +
    '<button ' + (S.nightUsed.eat ? 'disabled' : '') + ' onclick="eatCoffee()">🍜 Makan malam & ngopi <small>(+' + eat + '% energi)</small></button>' +
    '<button ' + (S.nightUsed.konten || S.energy < 15 ? 'disabled' : '') + ' onclick="makeContent()">📸 Foto produk & bikin konten <small>(−15% energi, pesanan besok +' + kb + '%)</small></button></div>' +
    '<button class="big" onclick="showSummary()">Tidur & lihat rekap hari ini 😴</button>', {f:0.96, view:'night'});
}
function eatCoffee() { if (S.nightUsed.eat) return; S.nightUsed.eat = true; S.energy = clamp(S.energy + (u('kopi') ? 40 : 30), 0, 100); SFX.good(); showNight(); }
function makeContent() { if (S.nightUsed.konten || S.energy < 15) return; S.nightUsed.konten = true; S.energy -= 15; S.boost = u('ring') ? 0.35 : 0.2; toast('📸 Konten diposting. Besok semoga rame!', 'good'); showNight(); }
function showSummary() {
  SFX.click();
  S.phase = 'ringkas';
  pay(LIVING);
  if (S.money < 0 && S.saldo > 0) { const x = Math.min(S.saldo, -S.money + 50); S.saldo -= x; S.money += x; }
  hud();
  const m = metrics();
  if (S.pen >= 10) return finishGame('beku');
  if (S.money < 0) return finishGame('bangkrut');
  panel(
    '<h2>📊 Rekap ' + dateTxt(S.day, true) + '</h2>' +
    '<div class="sum"><span>Pesanan masuk</span><b>' + S.td.ordIn + '</b>' +
    '<span>Paket dikirim</span><b>' + S.td.ship + (S.td.late ? ' (' + S.td.late + ' telat)' : '') + '</b>' +
    '<span>Pesanan batal</span><b>' + S.td.cancel + '</b>' +
    '<span>Chat dibalas</span><b>' + S.td.chatAns + '/' + S.td.chatIn + '</b>' +
    '<span>Jual langsung di etalase</span><b>' + S.td.walk + '</b>' +
    (feat('rakit') ? '<span>Pendapatan jasa rakit/instal</span><b>' + rp(S.td.jasa) + '</b>' : '') +
    '<span>Dana cair hari ini</span><b>' + rp(S.td.rel) + '</b>' +
    '<span>Uang masuk rekening</span><b>' + rp(S.td.inc) + '</b>' +
    '<span>Uang keluar (kulakan, kemasan, biaya)</span><b>−' + rp(S.td.exp) + '</b>' +
    '<span><b>🏦 Rekening</b></span><b>' + rp(S.money) + '</b>' +
    '<span>🏪 Saldo Penjual</span><b>' + rp(S.saldo) + '</b>' +
    '<span>⏳ Dana tertahan</span><b>' + rp(heldTotal()) + '</b>' +
    '<span>Rating · chat · telat</span><b>★' + ratingTxt() + ' · ' + m.chat + '% · ' + m.late + '%</b>' +
    '<span>Poin penalti</span><b style="color:' + (S.pen >= 6 ? 'var(--bad)' : 'inherit') + '">' + S.pen + '/10</b></div>' +
    '<p class="mute">Masih perlu dikemas: ' + byStatus('baru').length + ' · siap kirim: ' + byStatus('siap').length + (S.jobs.some(j => j.st === 'jadwal') ? ' · jadwal rakit dipindah ke besok: ' + S.jobs.filter(j => j.st === 'jadwal').length : '') + '.</p>' +
    '<button class="big" onclick="nextDay()">Hari berikutnya ☀️</button>', {f:0.99, view:'night'});
}
function nextDay() { S.day++; S.energy = clamp(S.energy + 60, 0, 100); S.rush = false; showHub(); }
function finishGame(kind) {
  clearInterval(timer); clearInterval(liveTimer); live = null;
  stopWorld(); closeModal();
  if (kind !== 'menang') clearSave();
  showEnd(kind);
}
function showEnd(kind) {
  clearInterval(timer); stopWorld(); closeModal();
  let title, text, btn = '<button class="big" onclick="begin()">Main lagi dari awal</button><button class="big alt" onclick="showStart()">Ke menu awal</button>';
  if (kind === 'menang') {
    title = '🏆 Penjual Unggulan!';
    text = 'Dalam ' + S.day + ' hari, ' + STORE + ' tumbuh dari kios kecil jadi toko perlengkapan rumah dengan gudang, truk kargo, dan jasa rakit. ' + S.stat.done + ' pesanan selesai, ' + S.stat.rakit + ' jasa rakit/instal, omzet ' + rp(S.stat.omzet) + ', rating ★' + ratingTxt() + '.';
    btn = '<button class="big" onclick="renderHub()">Lanjut jualan (mode bebas)</button>' + btn;
    SFX.win();
  } else if (kind === 'beku') { title = '🧊 Toko dibekukan'; text = 'Poin penalti mencapai 10 (telat kirim, pesanan batal, atau teknisi nggak datang). Marketplace membekukan toko.'; }
  else { title = '💸 Modal habis'; text = 'Rekening minus dan Saldo Penjual juga habis. Dana pembeli baru cair setelah paket sampai, apalagi barang besar. Kulakan secukupnya.'; }
  panel('<h1>' + title + '</h1><p>' + text + '</p>' + btn, {f:kind === 'menang' ? 0.7 : 0.95, view:'start'});
}

function boot() {
  const b = $('#boot');
  if (b) { b.classList.add('off'); setTimeout(() => b.remove(), 600); }
  showStart();
}
