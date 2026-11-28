# 📦 Olshop Simulator 3D

Simulator **admin olshop** di kios kampung, dalam 3D. Kamu ngelola toko online kecil *Berkah Online* di marketplace fiktif *Tokoku*: balas chat, packing, kirim paket tepat waktu, atur uang yang ketahan di marketplace, dan naik level dari **Penjual Baru** sampai **Penjual Unggulan**.

**▶ Main langsung:** https://radityailhamsyah11.github.io/olshop-simulator-3d/

Terinspirasi suasana game *life sim* warung Indonesia (diorama kampung, siang-malam, hujan, kucing kampung). Semua model, tekstur, suara, dan musik dibuat sendiri secara prosedural. Tidak ada aset, karakter, atau UI dari game lain.

## Alur kerja (realistis)
1. **Chat masuk** → balas cepat (persentase chat dibalas dinilai).
2. **Pesanan masuk** dengan status *Perlu dikemas*. Pesanan sebelum jam 12:00 (atau tadi malam) **wajib dikirim hari itu sebelum 16:30**.
3. **Ambil barang** di rak stok → **packing** di meja: pilih kemasan (polymailer / kardus / bubble wrap), tempel resi → *Siap kirim*.
4. **Serahkan** ke agen ekspedisi di ujung jalan (atau kurir pickup mulai Level 3) → *Dikirim*.
5. Paket sampai 1–2 hari kemudian → *Selesai* → **dana cair ke Saldo Penjual** (sudah dipotong biaya) → **tarik ke rekening** buat kulakan.

Telat kirim = +1 poin penalti. Pesanan lewat batas sehari = dibatalkan sistem (+2 poin). 10 poin seminggu = **toko dibekukan**.

## Potongan & pajak (kondisi 2026, disederhanakan)
| Komponen | Di game |
|---|---|
| Biaya admin per kategori | 6,5–8% (sudah termasuk PPN 12% × DPP 11/12 ≈ 11%) |
| Biaya proses pesanan | Rp1.250 per pesanan |
| PPh 22 marketplace (PMK 37/2025) | 0,5% dari omzet, **kecuali** kirim surat pernyataan omzet ≤ Rp500 juta/tahun |
| Gratis Ongkir XTRA (opsional, Lv4) | +4% per pesanan, maks Rp10.000 |
| Iklan toko (opsional, Lv4) | Rp25.000/hari |
| PPN dari pembeli | Tidak dipungut (penjual belum PKP) |

Angka disederhanakan untuk game. Tarif asli bisa beda per kategori/program: cek Seller Center marketplace dan pajak.go.id.

## Level & tugas
| Level | Tugas naik level | Yang terbuka |
|---|---|---|
| 🌱 1 Penjual Baru | 5 pesanan selesai · kirim surat pernyataan pajak · rating ≥ 4,3 · tarik dana 1× | Kaos polos saja, 2–3 pesanan/hari |
| 🌿 2 Penjual Aktif | 20 pesanan · rating ≥ 4,4 · chat ≥ 80% · telat ≤ 15% · 1 upgrade | Case HP, nego, upgrade toko, pembeli etalase |
| ⭐ 3 Penjual Terpercaya | 45 pesanan · rating ≥ 4,5 · chat ≥ 85% · telat ≤ 10% · batal ≤ 5% · omzet Rp2 juta | Mug (pecah belah), pickup kurir, komplain/retur, Live |
| 🌟 4 Penjual Bintang | 90 pesanan · rating ≥ 4,6 · chat ≥ 90% · telat ≤ 5% · batal ≤ 3% · omzet Rp5 juta | Tas, reseller, iklan, Gratis Ongkir XTRA |
| 🏆 5 Penjual Unggulan | Tamat (bisa lanjut mode bebas) | Serum wajah |

Kalender mulai **Senin, 7 Desember 2026**: musim hujan, **Harbolnas 12.12**, gajian tanggal 25 dan 1. Sewa kios + listrik + kuota dibayar tiap Senin.

## Kontrol
| Aksi | Desktop | HP |
|---|---|---|
| Jalan | WASD / panah, atau klik tanah | Joystick kiri bawah, atau tap tanah |
| Aksi | E / Spasi | Tombol oranye kanan bawah |
| Buka HP | Q | Tombol 📱 |
| Tutup jendela | Esc | Tombol di jendela |

## Teknis
- JavaScript biasa tanpa build step + **Three.js r170** (di-vendor di `vendor/`).
- `src/game.js`: logika game (pesanan, biaya, pajak, level, chat, packing, waktu).
- `src/world3d.js`: dunia 3D prosedural, kamera diorama 3/4, tone mapping ACES, tekstur kanvas (genteng, aspal, paving, keramik).
- `src/audio.js`: efek suara & musik WebAudio.
- `legacy/v0.5.html`: prototipe 2D awal. `docs/PLAN_3D.md`: rencana migrasi.

```bash
python3 -m http.server 8000   # lalu buka http://localhost:8000
```

## Lisensi
Kode: [MIT](LICENSE). Three.js: MIT (lihat `vendor/THREE_LICENSE`). Lihat juga [CREDITS.md](CREDITS.md).
