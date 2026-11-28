# Olshop Simulator: Rencana Upgrade ke 3D (untuk sesi Claude Code)

## Tujuan
Ubah tampilan dunia dari 2D side-view (canvas) jadi **3D low-poly bergaya kampung yang cozy**, bisa dimainkan di browser (desktop dan HP), tanpa mengubah aturan main yang sudah jalan.

Referensi rasa: Warung Life Simulator. Semua aset harus **buatan sendiri atau berlisensi bebas (CC0)**. Jangan menyalin aset, karakter, atau logo game aslinya.

## Titik awal
- `index.html` (v0.5): satu file, logika game + UI + render 2D canvas jadi satu.
- Logika yang sudah jalan dan jangan diubah perilakunya: state `S`, `tick()`, chat dan pembeli, packing, rak, kulakan, harga, upgrade, Live, malam, ringkasan, cerita Dina, bab, bangkrut.
- UI modal (HP, rak, packing, hub pagi, cerita) berbasis HTML/CSS dan **tetap dipakai**. Hanya dunia di canvas yang diganti.

## Keputusan teknis (rekomendasi)
| Hal | Pilihan | Alasan |
|---|---|---|
| Engine | **Three.js** + Vite | Ringan, cocok web dan HP, paling banyak referensi |
| Bahasa | JavaScript atau TypeScript | TS lebih aman saat kode membesar |
| Model | **Procedural dulu** (box, silinder, kerucut, warna flat) | Tanpa aset eksternal, lisensi aman, cepat diiterasi |
| Aset tambahan | Opsional: pack CC0 (Kenney, Quaternius) | Cek lisensi tiap file dan catat di `CREDITS.md` |
| Gaya | Low-poly, flat shading, warna hangat, fog tipis | Murah di GPU dan konsisten dengan game kampung |
| Build | `vite-plugin-singlefile` jadi satu `index.html` | Bisa dipublish lagi sebagai artifact |
| Hosting nyata | GitHub Pages atau Netlify | Artifact punya CSP ketat dan tidak bisa fetch aset luar |

## Arsitektur: pisahkan logika dan render
1. Pecah file jadi modul:
   - `game/state.js` (S, konstanta P, UPG, CH, dll), `game/tick.js`, `game/chat.js`, `game/packing.js`, `game/economy.js`, `game/story.js`
   - `ui/` (hub, HP, rak, packing, cerita): HTML/CSS seperti sekarang
   - `render/` (baru, 3D)
2. Buat antarmuka renderer, supaya render 2D lama bisa tetap jadi cadangan:
   - `renderer.init(container)`
   - `renderer.update(dt, S)` dipanggil tiap frame, membaca state saja (posisi pemain, outbox, antrean agen, kurir, jam, event)
   - `renderer.fx(type, pos, text)` untuk teks melayang (+Rp, ⭐, 📦)
   - `renderer.onNear(cb)` melaporkan stasiun terdekat
   - `renderer.dispose()`
3. Fungsi lama yang diganti: `startWorld`, `frame`, `draw*`, `person`, `bike`, input canvas. Fungsi lain tetap.

## Dunia 3D
- Layout tetap sama secara logika: kios (rak, meja packing, rak kirim, zona kurir) di satu sisi, jalan kampung memanjang, agen ekspedisi di ujung. Jarak jalan kaki harus setara sekarang, karena pace sudah dituning (kecepatan jalan 170 px/s di lebar dunia 1700, jadi sekitar 10 detik dari kios ke agen).
- Kamera third-person yang mengikuti pemain, sudut miring, agak jauh. Boleh geser sedikit kiri-kanan.
- Pemain: karakter low-poly dengan animasi jalan (ayunan kaki dan tangan), membawa tumpukan paket yang kelihatan.
- Lingkungan: jalan tanah, rumah kampung, pohon kelapa dan pohon besar bergoyang, sawah berpetak, gunung di kejauhan, awan.
- NPC: warga jalan-jalan, motor lewat, antrean agen (jumlah mengikuti `S.queue`), kurir naik motor antre di zona kurir.
- Siklus waktu: warna langit, arah matahari, dan tint mengikuti `S.t / DAY` (pagi, siang, sore oranye, malam). Efek hujan saat event `hujan`.
- Interaksi: pemain mendekat ke stasiun, muncul highlight dan tombol aksi (logika `near` dan `actLabel` tetap).

## Kontrol
- Desktop: WASD atau panah, E atau Spasi untuk aksi.
- HP: joystick virtual di kiri bawah (atau tombol ◀ ▶ yang sudah ada), tombol 📱 dan Aksi di kanan bawah. Tap-to-move di tanah opsional.
- Tombol HP 📱 tetap bisa dibuka di mana saja.

## Fase kerja
1. **Refactor tanpa mengubah tampilan**: pecah modul, pasang antarmuka renderer, render 2D lama dibungkus jadi `render2d`. Test: main sampai bab 1 identik dengan v0.5.
2. **Scene 3D dasar**: Three.js, lantai, kios kotak, kamera follow, pemain kotak yang bisa jalan. Stasiun terdeteksi dan tombol aksi jalan.
3. **Dunia lengkap**: kios detail, jalan kampung, sawah, rumah, pohon, agen, langit dan siklus waktu.
4. **Karakter dan NPC**: animasi jalan, bawa paket, antrean agen, kurir, warga, motor lewat.
5. **Efek dan polish**: teks melayang, partikel debu, hujan, highlight stasiun, suara opsional (WebAudio sintetis atau CC0).
6. **Performa dan HP**: batasi draw call (instancing untuk pohon dan padi), `pixelRatio` maksimal 2, bayangan sederhana atau blob shadow, fallback ke `render2d` jika WebGL gagal.
7. **Build dan rilis**: single-file build, uji di HP, publish.

## Kriteria selesai
- Alur penuh jalan di 3D: chat → rak → packing → rak kirim → agen atau kurir → rating dan uang.
- Waktu berhenti saat modal rak atau packing terbuka, sama seperti sekarang.
- 30 fps atau lebih di HP Android kelas menengah, dan muat dalam satu file HTML.
- Tidak ada aset berhak cipta pihak lain. `CREDITS.md` ada kalau memakai aset CC0.
- Tes otomatis (jsdom atau Playwright) untuk logika tetap lolos. Tambah screenshot test untuk scene 3D.

## Risiko dan catatan
- Ukuran file: Three.js minified sekitar 600 KB. Pakai tree-shaking dan import seperlunya.
- Artifact claude.ai: tidak boleh fetch eksternal dan `localStorage` tidak andal. Model dan tekstur harus procedural atau di-inline (base64). Kalau mau aset berat, host di tempat lain.
- WebGL di jsdom tidak jalan. Uji render pakai Playwright dengan Chrome sungguhan.
- Angka keseimbangan (harga, biaya bab, kecepatan) masih kasar. Jangan diubah selama migrasi render, lakukan di fase terpisah setelah playtest.
- Balance dan alur cerita ada di kode v0.5. Cerita Dina (4 bab, tenggat hari 6/12/18/24) tetap dipakai.

## Prompt pembuka untuk Claude Code
> Baca `PLAN_3D.md` dan `index.html` (v0.5). Mulai dari Fase 1 saja: refactor jadi modul dengan antarmuka renderer, tanpa mengubah perilaku atau tampilan. Jalankan tes yang ada, lalu berhenti dan laporkan sebelum lanjut ke Fase 2.
