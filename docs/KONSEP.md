# Konsep v1: "Karier di Plaza" (draft untuk direview)

> Status: **draft konsep, belum dibangun.** Coret, tambahin, atau komentarin langsung di file ini.

## 1. Pitch singkat
Kamu karyawan baru di grup ritel perlengkapan rumah. Mulai dari **staf toko fisik** (isi rak, kasir, bantu pembeli), lalu pegang **omnichannel/olshop** (pesanan online diambil dari stok toko), rotasi ke **toko furnitur** dengan jasa rakit, naik jadi **kepala shift** dan **store manager**.

Tiap naik jabatan, **1 karyawan baru masuk ke timmu**. Kamu yang melatih dia. Setelah lulus, dia ngambil alih kerjaan yang udah kamu kuasai, jadi kamu bisa fokus ke tanggung jawab baru. Di akhir game, kamu memimpin satu tim penuh yang semuanya hasil didikanmu.

Main langsung di dunia 3D (jalan, ambil barang, layani orang) seperti versi sekarang. Ini bukan game tycoon penuh tabel.

## 2. Keputusan
| Topik | Keputusan | Status |
|---|---|---|
| POV | Karyawan yang naik karier. Rasa "pemilik" baru muncul di level manager/area | ✅ disepakati |
| Lingkup | Mulai dari 1 plaza, 1 toko. Toko lain ditambah bertahap | ✅ disepakati |
| Nama brand | **Plesetan semua** (game publik). Nggak pakai nama/logo asli | ✅ disepakati |
| "Training karyawan baru" | **Misi di dalam game.** Tiap naik jabatan, tim di bawahmu **nambah 1 orang** yang harus kamu latih (lihat bagian 5b) | ✅ disepakati |
| Ekonomi | KPI + gaji/insentif + naik jabatan, bukan untung-rugi toko | ✅ disepakati |
| Materi pajak & biaya marketplace (v0.7) | Nggak dipakai di M1. Diputuskan lagi di M2 (bisa jadi cerita sampingan UMKM mitra RapiRapi) | ⏳ nanti |
| Kode v0.8 (katalog + jasa rakit) | Disimpan di branch `wip/v0.8-rapirapi`, dipakai lagi di M3 | ✅ |

### Nama plesetan (usulan, gampang diganti)
| Asli | Di game | Peran di game |
|---|---|---|
| Kawan Lama Group | **Kawan Baru Group** | Perusahaan tempat kerja |
| AZKO | **AZAKA** | Toko perkakas & rumah tangga (toko pertama) |
| INFORMA | **Furnima** | Toko furnitur & elektronik rumah |
| Toys Kingdom | **Toy Kastil** | Toko mainan (opsional, belakangan) |
| ruparupa | **RapiRapi** | Platform belanja online / omnichannel |
| Clean & Care | **Rapi & Rawat** | Jasa rakit & instalasi |
| Danakini | **DanaNanti** | Cicilan / paylater |
| Living World / Living Plaza | **Plaza Kawan Baru** | Plaza tempat toko-toko berada |

Logo, warna, dan desain toko dibuat sendiri, bukan meniru brand aslinya.

## 3. Dunia
- **Plaza 2 lantai** di pinggir jalan kota kecil: AZAKA di lantai dasar, Furnima di sebelahnya, food court (latar & isi energi), loading dock di belakang.
- **Gudang belakang toko**: stok, area packing online, titik serah kurir.
- **Jalan & perumahan** di sekitar plaza: rumah pembeli buat jasa rakit/instalasi (mekanik v0.8).
- Kampung lama (versi sekarang) bisa jadi **rumah/kos karakter**: pulang tiap malam, istirahat, Pak Darto dan kucing tetap ada.

## 4. Karakter & NPC
- **Kamu**: lulusan baru, hari pertama kerja.
- **Mentor / supervisor**: ngasih briefing pagi, ngecek kerjaan, ngasih tips (gantiin peran Pak Darto di toko).
- **Rekan kerja**: kasir, staf gudang, CS online. Bisa dimintain tolong atau malah nambah kerjaan.
- **Pembeli** dengan tipe: buru-buru, bingung cari barang, tukang tanya, minta diskon, komplain, member setia.
- **Anggota timmu** (1 orang baru tiap naik jabatan): punya nama, wajah, dan sifat (teliti/ceroboh, cepat/lambat, ramah/kaku) yang berubah sesuai cara kamu melatih.

## 5. Jenjang karier (level = jabatan)
Tiap level punya **daftar tugas** yang jelas (seperti v0.7). Semua tugas beres = **evaluasi bulanan** → naik jabatan.

| Lv | Jabatan | Tempat | Kerjaan baru | Tim | Contoh tugas naik level |
|---|---|---|---|---|---|
| 1 | Staf training | AZAKA | Isi rak sesuai planogram, cek label harga, antar pembeli ke lorong yang benar | Sendiri (dibimbing mentor) | 30 barang dipajang benar, 10 pembeli dibantu, 0 label salah |
| 2 | Staf toko | AZAKA | Kasir (scan, kembalian/QRIS), daftar member, retur, racik warna cat / duplikat kunci | **+1**: staf rak | Akurasi kasir ≥ 98%, 5 member baru, **latih staf rak sampai lulus** |
| 3 | Staf omnichannel | AZAKA + gudang | Pesanan **RapiRapi**: ambil dari rak toko, packing, serah kurir, konter **ambil di toko**, chat CS | **+1**: kasir | SLA kirim ≥ 95%, 0 salah kirim, **latih kasir sampai lulus** |
| 4 | Staf senior (rotasi) | Furnima | Tata showroom, konsultasi ukuran ruangan, kirim barang besar, jadwal **Rapi & Rawat** (rakit/instal) | **+1**: staf packing online | 5 jasa rakit beres, 3 proteksi terjual, **latih staf packing** |
| 5 | Kepala shift | AZAKA atau Furnima | Susun jadwal tim, bagi tugas, stock opname, tangani komplain berat | **+1**: teknisi rakit | Target shift tercapai 5×, selisih stok < 1%, **latih teknisi** |
| 6 | Store manager | Satu toko | Budget promo, putuskan event (12.12, gajian, back to school), laporan bulanan | **+1**: CS / konsultan | KPI toko hijau 2 bulan berturut-turut, semua anggota tim lulus |
| 7* | Area manager | Beberapa toko | Rasa "pemilik": buka cabang, pilih brand yang dikembangin, bagi budget. Anggota tim terbaik bisa diangkat jadi kepala shift cabang baru | **+1** per cabang | Mode bebas / endgame |

### 5b. Misi melatih tim (inti game)
Tiap naik jabatan, satu karyawan baru masuk. Dia dapat **peran** sesuai kerjaan yang baru kamu tinggalkan (staf rak, kasir, packing, teknisi, CS).

1. **Hari pertama:** dia masih nempel kamu. Kamu tunjukkan caranya dengan mengerjakan tugasnya sambil dia nonton (demo).
2. **Latihan:** dia nyoba sendiri, kamu awasi. Kalau dia salah langkah (salah slot rak, salah kembalian, kemasan nggak pas), kamu pilih respons: **koreksi baik-baik**, **ambil alih**, atau **biarkan biar belajar**. Tiap pilihan ngaruh ke skill, kepercayaan diri, dan mood-nya.
3. **Ujian:** dia ngerjain sendiri tanpa dibantu. Lulus kalau akurasinya ≥ batas. Nggak lulus = latihan lagi besoknya.
4. **Lulus:** dia ngerjain peran itu otomatis tiap shift. Kualitasnya tergantung nilai latihan. Sesekali masih bisa salah, jadi tetap perlu dicek, apalagi kalau dia lagi capek.

Kenapa ini seru: kerjaan di level awal (isi rak, kasir) lama-lama diambil timmu, jadi game nggak repetitif. Tapi hasil kerja tim tergantung seberapa bagus kamu ngelatih mereka. Tim yang dilatih asal-asalan bikin KPI toko anjlok pas kamu udah jadi manager.

## 6. Alur satu hari kerja (core loop)
1. **Pagi (kos):** cek HP, energi, jadwal shift.
2. **Briefing** di toko: target hari ini, promo aktif, kejadian (barang datang, event, staf sakit).
3. **Shift** 08:00–17:00 di dunia 3D: tugas mengalir (pembeli, rak kosong, pesanan online, komplain). Waktu berhenti saat mini-game yang butuh fokus (seperti packing sekarang).
4. **Closing:** setor kasir, cek stok, laporan shift.
5. **Malam:** istirahat, makan, belajar (skill), pulang ke kampung.
6. **Akhir bulan:** evaluasi KPI → gaji + insentif → naik jabatan kalau tugas beres.

## 7. Ekonomi & KPI (gantinya untung-rugi toko)
- **KPI yang dinilai:** penjualan vs target, rating/kepuasan pembeli, akurasi kasir & stok, SLA pesanan online, komplain selesai.
- **Uang pribadi:** gaji (UMR-ish) + insentif KPI + komisi member/proteksi. Dipakai buat makan & kopi (energi), kos, sepatu kerja (jalan lebih cepat), kursus (buka skill), tabungan.
- **Uang toko** baru dipegang di level manager: budget promo, staf, stok.
- Materi **biaya marketplace & PPh 0,5% (v0.7)**: dipindah jadi cerita sampingan ("bantu UMKM mitra RapiRapi") atau dibuang. Perlu diputuskan.

## 8. Daftar mini-game
| Mini-game | Level | Mekanik singkat | Bisa jadi modul training? |
|---|---|---|---|
| Isi rak (planogram) | 1 | Taruh barang di slot yang benar sesuai gambar planogram | ✅ |
| Cek label harga | 1 | Temukan label yang beda dengan sistem | ✅ |
| Antar ke lorong | 1 | Pembeli tanya barang → jalan ke lorong yang benar | ✅ |
| Kasir | 2 | Scan, cek promo, kembalian tunai / QRIS, tawarkan member | ✅ |
| Racik warna cat / duplikat kunci | 2 | Urutan langkah + ketelitian | ✅ |
| Packing online | 3 | **Sudah ada** (v0.7): isi paket, kemasan, resi | ✅ |
| Konter ambil di toko | 3 | Cocokkan kode pesanan, cek KTP/kode, serahkan | ✅ |
| Chat CS | 3 | **Sudah ada**: pilih jawaban, sabar pembeli | ✅ |
| Konsultasi ruangan | 4 | Ukur ruangan pembeli → rekomendasi ukuran lemari/sofa | ✅ |
| Rakit / instalasi | 4 | **Sudah ada** (v0.8): urutan langkah di rumah pembeli | ✅ |
| Stock opname | 5 | Hitung stok, cari selisih | ✅ |
| Susun jadwal shift | 5 | Puzzle: tutup semua jam sibuk dengan staf terbatas | ✅ |
| Tangani komplain | 5 | Dialog bercabang, pilih solusi sesuai kebijakan | ✅ |
| Melatih anggota tim | 2–7 | Anggota baru ngerjain mini-game di atas (diperankan AI), kamu pilih koreksi/ambil alih/biarkan; skill & mood-nya berubah | inti |

Langkah-langkah SOP di tiap mini-game disimpan di file data (`data/sop/*.json`), bukan ditanam di kode, supaya gampang disesuaikan dengan SOP asli.

## 9. Yang dipakai ulang dari build sekarang
| Sudah ada | Dipakai buat |
|---|---|
| Engine 3D, kamera diorama, karakter, joystick, HP | Semua |
| Sistem level + daftar tugas (v0.7) | Jenjang karier |
| Chat pembeli, pesanan, packing, kurir, batas kirim | Babak omnichannel (Lv3) |
| Jasa rakit + mini-game, proteksi, cicilan (v0.8, belum di-push) | Furnima (Lv4) |
| Pipeline Blender (`tools/blender`) + 18 model | Produk, truk, rak gudang; ditambah fixture toko |
| Kampung, Pak Darto, kucing, siklus siang-malam, hujan | Rumah/kos karakter |

## 10. Aset Blender yang perlu dibikin
- **Fixture toko:** gondola/rak supermarket, end-cap promo, meja kasir + mesin EDC, troli & keranjang belanja, papan lorong, mesin racik cat, rak kunci.
- **Gedung:** plaza 2 lantai (fasad, eskalator, pintu kaca), gudang & loading dock.
- **Produk AZAKA:** cat kaleng, perkakas (bor, palu, kunci), lampu, wadah, alat kebersihan.
- **Produk Furnima:** sudah ada sebagian (lemari, sofa, meja, TV, kulkas, AC), ditambah kasur & rak TV.
- **Karakter:** seragam per toko (warna beda), ID card.

## 11. Tahapan bangun (tiap tahap bisa langsung dimainkan)
| Tahap | Isi | Perkiraan ukuran |
|---|---|---|
| M1 | Plaza + AZAKA, Lv1–2 (rak, label, antar lorong, kasir), briefing & evaluasi bulanan, **anggota tim pertama + sistem latihan** | Besar (map, fixture, AI tim) |
| M2 | Gudang + omnichannel RapiRapi, Lv3 (pakai ulang sistem pesanan/packing), anggota tim ke-2 | Sedang |
| M3 | Furnima, Lv4 (showroom, konsultasi, rakit; pakai ulang v0.8), anggota tim ke-3 | Sedang |
| M4 | Kepala shift & store manager, Lv5–6 (jadwal, opname, komplain, budget), tim penuh | Sedang–besar |
| M5 | Opsional: Toy Kastil, area manager, buka cabang | Besar |

## 12. Risiko & catatan
- **Brand:** selama repo publik, tetap pakai nama plesetan dan desain sendiri.
- **Rasa realistis:** langkah kerja di mini-game sebaiknya dicek sama orang yang ngerti lapangan (kamu), biar terasa nyata buat yang kerja di ritel, walaupun ini bukan materi onboarding resmi.
- **AI anggota tim:** NPC yang bisa ngerjain tugas sendiri (jalan ke rak, layani kasir) itu bagian paling rumit di M1. Mulai sederhana: tugasnya otomatis berdasarkan nilai latihan, animasinya jalan di jalur tetap.
- **Lingkup:** godaan nambah toko itu besar. Kunci dulu M1–M3 sampai seru, baru lanjut.

## 13. Masukan tambahan (29 Nov): realisme POV karyawan
- **Awal kerja serba sendiri.** Di Lv1 toko masih kecil (AZAKA Express): kamu yang isi rak, ganti label, bantu pembeli, jaga kasir, **dan antar barang ke rumah pembeli**. Anggota tim baru datang bertahap.
- **Pengiriman.** Barang toko perkakas sering dibeli banyak (cat, ember, perkakas), jadi pembeli minta diantar. Kamu siapkan barang di gudang, naik motor toko, antar ke perumahan sebelum batas waktu.
- **Tekanan KPI.** Target penjualan naik tiap minggu. KPI jelek → Surat Peringatan (SP1–SP3) → PHK.
- **Uang pribadi.** Gaji mingguan (dipercepat) dipotong BPJS Kesehatan 1%, JHT 2%, JP 1%, dan PPh 21 (tarif efektif/TER). Gaji naik → pajak mulai kepotong / naik. Selisih kas kasir dipotong dari gaji.
- **Biaya hidup.** Makan siang (bekal / warteg / food court), kopi, transport, kos tiap Senin. Ada event harga naik. Kalau dompet kosong: kasbon ke HRD, dipotong gaji berikutnya.
