# 🛍️ Olshop Simulator 3D

Simulator jualan online di kios kampung, dibuat dengan grafis 3D low-poly yang cozy. Terinspirasi suasana game *life sim* warung Indonesia. Semua aset dibuat sendiri secara prosedural, tidak ada aset, karakter, atau logo dari game lain.

**▶ Main langsung:** https://radityailhamsyah11.github.io/olshop-simulator-3d/

## Ceritanya
Kamu baru lulus SMA dan jaga kios kecil di kampung, jualan lewat marketplace fiktif **Tokoku**. Adikmu, Dina, keterima kuliah dan butuh biaya. Kirim uang ke Dina sebelum tenggat tiap bab (hari 6, 12, 18, 24) sampai kalian punya ruko sendiri.

## Cara main
| Aksi | Desktop | HP |
|---|---|---|
| Jalan | WASD / panah, atau klik tanah | Joystick kiri bawah, atau tap tanah |
| Aksi (dekati benda dulu) | E / Spasi | Tombol oranye kanan bawah |
| Buka HP (chat, kulakan, harga, upgrade, Live, Dina) | Q | Tombol 📱 |
| Tutup jendela | Esc | Tombol di jendela |

Alurnya: **balas chat → ambil barang di rak → packing di meja (kemasan + resi) → ambil di rak kirim → antar ke agen ekspedisi di ujung jalan** (atau serahkan ke kurir kalau sudah upgrade).

Yang bikin seru:
- 🧍 Warga kampung mampir beli langsung di **etalase** (mulai hari 2). Kalau harga kemahalan, mereka bisa batal.
- 🐱 Kucing kampung bisa dielus (+energi), 👴 Pak Darto di bale-bale kasih tips.
- 🌦️ Siklus pagi-siang-sore-malam, hujan deras, mati listrik (lampu kios padam), tanggal kembar.
- 🔧 Upgrade kelihatan di kios: printer resi, ring light, kipas, mesin kopi, CCTV, Wi-Fi, zona kurir, sandal baru (jalan lebih cepat).
- 🔴 Live TikTok (mini game combo), 🔊 suara & musik gamelan sintetis (bisa di-mute).
- 💾 Simpan otomatis tiap pagi (di browser), bisa lanjut dari menu awal.

## Teknis
- JavaScript biasa (tanpa build step) + **Three.js r170** (di-vendor di `vendor/`, lisensi MIT).
- `src/game.js`: logika game (state `S`, `tick()`, chat, rak, packing, agen, Live, cerita Dina). Diturunkan dari prototipe v0.5 (`legacy/v0.5.html`), aturan dan angka tetap sama.
- `src/world3d.js`: dunia 3D prosedural (kios, jalan kampung, sawah, rumah, agen, NPC, siklus waktu, hujan). Mesh statis digabung (vertex color) jadi ±30–50 draw call supaya ringan di HP.
- `src/audio.js`: efek suara & musik via WebAudio (tanpa file audio).
- `docs/PLAN_3D.md`: rencana migrasi 2D → 3D.

### Jalankan lokal
```bash
python3 -m http.server 8000
# buka http://localhost:8000
```
(Harus lewat server karena pakai ES modules, tidak bisa dibuka langsung sebagai file.)

## Status
Prototipe v0.6. Angka keseimbangan (harga, biaya bab, kecepatan) masih kasar, sengaja belum diubah dari v0.5.
