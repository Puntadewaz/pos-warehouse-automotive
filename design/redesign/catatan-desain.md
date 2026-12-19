# Catatan desain · Redesign POS & gudang (AFO-255)

Dibuat oleh Dela untuk review founder, lalu dikerjakan ulang oleh Danang.
Status: **draf untuk review**. Belum dinyatakan final. Tema gelap saja.

## 1. Ringkasan brief

- **Pengguna utama:** kasir dan admin gudang bengkel sparepart mobil. Dipakai seharian di depan komputer, sering sambil melayani bengkel. Banyak angka rupiah dan kode part.
- **Tujuan bisnis:** nota cepat, stok akurat, piutang tertagih, opname tanpa salah hitung.
- **Aksi utama per layar:** cari part, buat nota, catat pembayaran, isi hasil opname.
- **Kepribadian brand (asumsi, belum dikonfirmasi):** teknis, tegas, bisa diandalkan, sedikit "bengkel". Tidak ada brand guideline dari client, jadi ini tidak dianggap fakta.

### Asumsi yang belum dikonfirmasi

1. Tidak ada logo atau warna brand dari client. Kuning amber dipilih sebagai aksen tunggal (lihat bagian 2).
2. Tema terang belum diminta, jadi belum dibuat.
3. Font display (Bahnschrift) dan body (Inter) belum dipastikan tersedia di perangkat kasir. Render PNG memakai font fallback.
4. Data contoh mengikuti `DEMO_NOTES.md` (seed). Nama bengkel, nomor nota, dan harga adalah ilustrasi.
5. Tombol "Simpan opname" dan "Kirim WA" hanya tampilan. Tidak ada perilaku nyata.

## 2. Strategi warna

Warna dipilih dari kebutuhan kerja, bukan dari selera. Sumbernya: nuansa instrumen dan pelat kendaraan.

| Peran | Nilai | Alasan |
|---|---|---|
| Latar app | `#0e1013` | Graphite hampir hitam, tidak #000 murni, supaya tidak menyilaukan saat kerja lama. |
| Permukaan kartu | `#15181d` / `#1c2026` / `#262b33` | Elevasi lewat permukaan lebih terang, bukan bayangan. |
| Teks utama | `#eef1f5` | Kontras tinggi untuk angka rupiah. |
| Aksen amber | `#ffc233` | Warna utama yang diminta founder untuk hover/aktif. Berasosiasi dengan lampu sein dan pelat kuning. Dipakai hemat: tombol utama, tombol AI (teks), aktif sidebar, kode rak. |
| Sukses | `#43d495` | Hijau sejuk, dibedakan dengan ikon centang. |
| Peringatan | `#ff9d45` | Oranye, sengaja dibedakan dari amber aksen. Peringatan selalu pakai ikon segitiga + teks. |
| Bahaya | `#ff6f6f` | Ikon silang + teks "Habis" / "error". |
| Info | `#86bdff` | Jatuh tempo yang belum mendesak. |

Proporsi kira-kira 60% netral, 30% permukaan pendukung, 10% aksen.

**Keputusan sadar:** peringatan memakai oranye, bukan kuning. Kuning sudah dipakai untuk aksi dan aktif, jadi kalau dua-duanya kuning, pengguna tidak bisa membedakan "ini tombol" dari "ini peringatan".

### Hasil cek kontras (WCAG 2.2 AA)

Dihitung dengan `contrast.py` (skrip di luar repo). Hasil: **semua pasangan lulus**.

| Pasangan | Rasio | Syarat | Hasil |
|---|---|---|---|
| Teks utama di latar | 16.82 | 4.5 | Lulus |
| Teks utama di kartu | 15.70 | 4.5 | Lulus |
| Teks sekunder di kartu | 10.35 | 4.5 | Lulus |
| Teks sekunder di header tabel | 9.51 | 4.5 | Lulus |
| Teks muted (meta) di kartu | 6.58 | 4.5 | Lulus |
| Teks muted di header tabel | 6.05 | 4.5 | Lulus |
| Aksen kuning di kartu (teks AI, link) | 11.03 | 4.5 | Lulus |
| Teks tombol primer (ink di amber) | 11.55 | 4.5 | Lulus |
| Hover tombol primer | 13.38 | 4.5 | Lulus |
| Status ok di kartu | 9.40 | 4.5 | Lulus |
| Status peringatan di kartu | 8.61 | 4.5 | Lulus |
| Status bahaya di kartu | 6.57 | 4.5 | Lulus |
| Status bahaya di baris hover | 6.04 | 4.5 | Lulus |
| Status info di kartu | 9.10 | 4.5 | Lulus |
| Cincin fokus di latar | 13.68 | 3.0 | Lulus |
| Border input di permukaan | ≥ 3.0 | 3.0 | Lulus (setelah border dinaikkan ke `#6b7585`) |
| Ikon sidebar tidak aktif | 10.35 | 3.0 | Lulus |

Catatan: angka tabel dihitung dari nilai token. Pemeriksaan buta warna (protanopia, deuteranopia, tritanopia) **belum dijalankan**. Status tetap terbaca karena selalu ada ikon dan teks.

## 3. Token desain

Lengkapnya di `tokens.json`. Ringkasnya:

- **Tipografi:** judul halaman 32/1.1 display 700. Angka KPI 30/1.1 display 700, angka tabular. Judul kartu 16/1.3 semibold. Isi 14/1.5. Header tabel 12 uppercase semibold. Meta 13. Kode rak dan SKU mono 12–13.
- **Spasi:** skala 4/8. Dipakai: 4, 8, 12, 16, 20, 24, 32, 40.
- **Radius:** 6 (kecil, kode rak), 10 (tombol, input), 14 (kartu), 18 (kartu login, modal).
- **Shadow:** hanya untuk modal (`0 24px 60px rgba(0,0,0,.55)`). Kartu tidak memakai bayangan.
- **Motion:** 120–180ms, easing `cubic-bezier(.2,.7,.2,1)`. Hormati `prefers-reduced-motion`: matikan transisi (belum ada di mockup statis).
- **Target sentuh:** minimal 44px, termasuk tombol di tabel dan ikon sidebar.

## 4. Alur dan layar

| # | File | Layar | Aksi utama |
|---|---|---|---|
| 00 | `00-komponen-state.html` | Lembar komponen dan semua state | Referensi untuk Danang |
| 01 | `01-login.html` | Masuk | Masuk |
| 02 | `02-dashboard.html` | Dashboard | Penjualan baru; buka saran pesan ulang (satu klik, semua saran tampil) |
| 03 | `03-cari-part.html` | Cari Part + panel hasil AI | Tambah ke nota |
| 04 | `04-penjualan-nota.html` | Penjualan baru (nota, 3 harga) | Simpan nota |
| 05 | `05-piutang.html` | Piutang + draf WA AI | Catat bayar; buat draf WA |
| 06 | `06-stok-opname.html` | Stok Opname + peringatan selisih AI | Isi alasan lalu simpan opname |
| 07 | `07-riwayat-stok.html` | Riwayat stok | Filter jenis dan periode |
| 08 | `08-modal-catat-pembayaran.html` | Modal catat pembayaran | Simpan pembayaran |

Alur utama kasir (cari → nota → simpan) hanya memakai 3 layar dan tidak perlu pindah halaman untuk harga. Harga tiga tingkat ada di tabel yang sama.

### Keputusan yang dipertahankan dari keputusan founder

- **Tombol Keluar:** selebar sidebar, tanpa border, ikon logout, paling bawah.
- **Tombol AI:** teks kuning tanpa kotak. Saran pesan ulang = satu klik yang membuka **semua** saran sekaligus (3 part, plus estimasi biaya beli).
- **Menu sidebar:** berikon. Hover dan aktif kuning.
- **Label "Paket Pintar · contoh tampilan":** tampil di setiap hasil AI (dashboard, cari part, draf WA, peringatan opname).
- **Kartu "stok hampir habis":** tanpa busur progres. Pakai angka "stok / min" dan status ikon.
- **Tabel angka:** rata kanan dengan `tabular-nums`.
- **Status:** ikon + warna + teks, tidak hanya warna.

### Keputusan yang saya ambil sendiri (bisa diubah founder)

1. **KPI "Lewat jatuh tempo" diganti "Jatuh tempo dalam 14 hari".** Alasan: data seed jatuh tempo 2 Jan 2027, jadi saat demo (19 Des 2026) belum ada yang lewat jatuh tempo. KPI itu akan menampilkan Rp 0 dan tidak berguna untuk direview. Kalau founder tetap mau "lewat jatuh tempo", ubah ke angka nol atau pakai data uji.
2. **Saran pesan ulang dibuka di tempat (inline), bukan popover.** Alasan: popover sulit dipakai di layar sentuh dan sulit dibaca lewat keyboard. Inline juga memberi ruang untuk semua saran tanpa scroll.
3. **Kode rak ditampilkan seperti pelat nomor** (mono, bingkai kuning). Ini elemen khas yang berakar pada konteks gudang dan otomotif.
4. **Piutang memakai tabel 4 kolom** dan panel draf WA yang lebih sempit, supaya tombol "Catat bayar" tidak terpotong pada lebar 1440px.
5. **Tidak ada grafik.** Tidak ada grafik penjualan harian. Alasan: belum ada brief data yang diminta, dan grafik akan menambah kepadatan tanpa keputusan baru.

## 5. Checklist quality & originality review

**Kualitas**

- [x] Kontras AA lolos semua pasangan teks dan komponen (lihat bagian 2)
- [x] Informasi tidak hanya lewat warna (ikon + teks di semua status)
- [x] Fokus keyboard terlihat (cincin kuning 2px, offset 2px)
- [x] Target sentuh ≥ 44px (tombol, ikon sidebar, chip, input)
- [x] Spasi dan tipografi konsisten dengan token
- [x] State tersedia: default, hover, fokus, aktif, nonaktif, loading, kosong, error, sukses (di `00-komponen-state.html`)
- [ ] Uji 5 detik / walkthrough dengan kasir sungguhan: **belum dilakukan**
- [ ] Tema terang: **belum dibuat**, di luar scope permintaan

**Orisinalitas**

- [x] Logo bisa diganti dan desain tetap masuk akal? Tidak tepat. Logo tidak ada di desain. Mark mobil kecil dipakai sebagai placeholder dan bisa diganti tanpa mengubah layout.
- [x] Tidak ada elemen yang disalin dari produk atau brand lain
- [x] Elemen khas: kode rak berbentuk pelat, garis kuning di tepi atas kartu login
- [x] Setiap keputusan visual punya alasan tertulis di bagian 2 dan 4

Catatan jujur: desain ini sudah lebih spesifik dari template dark-dashboard biasa, tapi masih berdekatan dengan pola dashboard gelap umum. Elemen khasnya masih kecil. Kalau founder ingin identitas yang lebih kuat, perlu logo atau warna brand dari client.

## 6. Risiko terbuka

1. **Font belum terpasang.** Bahnschrift dan Inter tidak ada di mesin render. PNG memakai fallback (Liberation Sans / Noto). Lebar teks di perangkat kasir bisa berbeda, terutama angka KPI. Danang perlu memastikan font tersedia atau memilih fallback yang sama.
2. **Responsif belum diuji.** Ada aturan media untuk ≤ 1280px dan ≤ 900px (sidebar disembunyikan), tapi tidak ada screenshot tablet atau ponsel. Kasir utama memakai desktop, jadi prioritasnya rendah.
3. **Aksesibilitas belum diuji dengan pembaca layar.** Struktur heading, `aria-current`, `aria-expanded`, dan `aria-invalid` sudah ditulis, tapi belum dicek dengan NVDA atau VoiceOver.
4. **Mockup statis.** Interaksi (buka saran, buka modal, popover) hanya tampilan. Danang perlu memastikan perilaku nyata: satu klik untuk semua saran, dan fokus berpindah ke modal lalu kembali saat ditutup.
5. **Data di mockup adalah ilustrasi.** Jumlah dan nama part mengikuti seed, tapi beberapa nilai (estimasi biaya, selisih, nota NT-04xx) dibuat untuk tampilan.
6. **App belum dijalankan untuk membandingkan.** Saya tidak menjalankan app asli (butuh Postgres dan migrasi) sebelum membuat mockup. Perbandingan dengan layar sekarang dilakukan lewat mockup v1 dan v2 di folder `design/`.
7. **AI belum diuji live.** Label "Paket Pintar · contoh tampilan" tetap dipasang. Kalau `AI_MODE=live` nanti, teks hasil AI perlu dicek ulang panjangnya.

## 7. Berkas

- `index.html`: daftar semua layar dengan thumbnail
- `00-komponen-state.html` sampai `08-modal-catat-pembayaran.html`: mockup statis mandiri (CSS inline, tanpa request eksternal)
- `*.png`: screenshot 1440px untuk tiap layar
- `tokens.json`: token tema gelap
- `catatan-desain.md`: dokumen ini
