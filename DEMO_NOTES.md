# Catatan Demo · Gudang & Penjualan Sparepart (AFO-241)

## Cara menjalankan (lokal, dari kondisi bersih)

Prasyarat: Node.js (dites dengan v26.15.0), npm, dan Docker atau Podman.

1. Jalankan Postgres lokal (sekali saja). Pakai `podman` jika itu yang dipasang:
   ```bash
   docker run -d --name pos-warehouse-pg -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=pos_warehouse -p 5432:5432 postgres:16-alpine
   ```
   Kalau container sudah pernah dibuat: `docker start pos-warehouse-pg`.
2. `cp .env.example .env` (nilai default sudah siap untuk demo lokal, lihat tabel di bawah).
3. `npm ci`
4. `npm run db:migrate`
5. `npm run db:seed -- --reset` (isi data contoh: 176 part, 6 model mobil, 6 pelanggan, 1 akun admin; `--reset` aman dijalankan ulang).
6. `npm run dev`, lalu buka http://localhost:3000/login dan masuk dengan `ADMIN_EMAIL` / `ADMIN_PASSWORD` dari `.env`.
7. Tes (di terminal lain): `npm test`. Verifikasi tambahan: `npm run typecheck`, `npm run lint`.

Build produksi lokal: `npm run build && npm start`.

### Isi `.env` (default demo)

| Variabel | Nilai default | Rahasia? | Catatan |
|---|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/pos_warehouse?sslmode=disable` | Tidak (dev lokal) | Postgres di localhost. Produksi wajib `sslmode=require` |
| `ADMIN_EMAIL` | `admin@example.com` | Tidak | Email akun demo |
| `ADMIN_PASSWORD` | `demo-lokal-12345` | Hanya untuk demo lokal | Ganti sebelum dipakai di tempat lain |
| `AI_MODE` | `demo` | Tidak | `demo` = hasil contoh dari data seed, tidak memanggil AI. `live` = memanggil Anthropic. Nilai lain dianggap `demo` |
| `ANTHROPIC_API_KEY` | kosong | Ya | Isi sendiri. Hanya dipakai saat `AI_MODE=live` |

`.env` sudah di-ignore git (`.env*`) dan tidak ikut di-commit. Jangan menaruh kunci API di `.env.example`.

### Mode AI (`AI_MODE`)

- **`demo` (default).** Semua tombol AI memunculkan hasil dari data seed, tanpa API key dan tanpa panggilan ke layanan AI. Setiap hasil diberi label "Paket Pintar · contoh tampilan". Ada jeda loading sekitar 1 detik, dan hasilnya sama setiap kali.
- **`live`.** `/api/ai/search` memanggil Anthropic. Tanpa `ANTHROPIC_API_KEY`, endpoint mengembalikan `503 AI_NOT_CONFIGURED` dengan pesan "Pencarian AI belum aktif". Halaman menampilkan pesan itu dengan tautan "Cari biasa" (ke `/parts`). Tidak ada error halaman. **Belum diuji live** karena belum ada kunci.
- Fitur contoh Paket Pintar (draf tagihan, peringatan stok, saran pesan ulang) selalu memakai data contoh, di mode mana pun.

### Contoh pertanyaan untuk demo (pencarian AI)

Keempat contoh ini sudah dicek memberi hasil teratas yang benar di data seed. Tombolnya juga ada di halaman Cari Part.

1. `kampas rem depan Avanza 2015` → Kampas rem depan (rak R-01-1)
2. `busi Innova` → Busi iridium (rak M-01-2)
3. `shockbreaker depan Avanza` → Shockbreaker depan kanan / kiri
4. `filter oli Xpander` → Filter oli (rak F-01-1)

### Catatan untuk demo

- **Tagihan contoh belum lewat jatuh tempo.** Nota bengkel di seed jatuh tempo 2 Jan 2027, jadi draf WA memakai kalimat "jatuh tempo", bukan "lewat jatuh tempo". Kalimat "lewat jatuh tempo" muncul setelah tanggal jatuh tempo lewat.
- **Selisih opname contoh hanya satu** (Timing belt, −1, rak M-01-3). Jadi "Peringatan selisih stok" menampilkan satu temuan.
- **`npm test` memakai database terpisah** (`pos_warehouse_test`, atau `TEST_DATABASE_URL` bila diisi). Script `scripts/test.mjs` membuat DB itu bila belum ada, menjalankan migrasi, mengisi ulang data contoh di DB test, lalu menjalankan test. DB demo tidak disentuh. Script menolak jalan bila DB test sama dengan DB demo.

## Fitur

| Fitur | Status | Catatan |
|---|---|---|
| Login 1 akun | Jalan | Cookie HttpOnly, SameSite=Lax, Secure di production |
| Cari part lewat mobil/tahun, atau nomor part | Jalan | `/parts`, `GET /api/parts` |
| Nota tunai/tempo, 3 harga (eceran/bengkel/grosir) | Jalan | `/sales/new`; stok berkurang otomatis |
| Stok opname (selisih dalam rupiah, wajib alasan) | Jalan | `/stock/opname`; selisih tercatat sebagai ADJUSTMENT |
| Riwayat stok | Jalan | `/stock/movements` |
| Piutang: saldo per bengkel, jatuh tempo, bayar sebagian | Jalan | `/receivables` |
| Dashboard: penjualan hari ini, stok hampir habis, total piutang, lewat jatuh tempo | Jalan | `/` |
| Pencarian AI (bahasa biasa) | Demo (default): hasil contoh dari data seed. Live: **belum diuji live** | `/parts`, `POST /api/ai/search`. Lihat bagian "Mode AI" |
| Draf pesan tagihan WA (AI) | Contoh dari data seed (tombol di panel) | `/receivables`, `GET /api/ai/demo/dunning-drafts`. Diberi label contoh |
| Peringatan selisih stok (AI) | Contoh dari data seed (tombol di panel) | `/stock/opname`, `GET /api/ai/demo/stock-alerts`. Diberi label contoh |
| Saran pesan ulang (AI) | Contoh dari data seed, tampil di popover yang dibuka tombol "Lihat saran pesan ulang (AI)" di header section "Stok hampir habis" | `/` (dashboard). Data dari `getDashboard`; `GET /api/ai/demo/reorder` masih ada tapi tidak dipakai UI |

## Aturan data

- Stok tidak pernah disimpan sebagai angka yang diubah langsung. Semua perubahan ada di `StockMovement`, stok = jumlah `qty`.
- Uang disimpan sebagai integer rupiah.
- Setiap bisnis punya `warehouseId`; saat ini hanya gudang `UTAMA`.

## Belum ada / di luar demo

- URL publik (Vercel + Neon/Supabase) belum dibuat: butuh akun dan kredensial.
- Uji AI langsung (`AI_MODE=live`) belum dilakukan: butuh `ANTHROPIC_API_KEY`.
- Desain visual (Dela) dan QA (Chika) belum dinilai di sini.
- Retur, pindah data dari Excel, barcode, PO, pajak, FIFO/rata-rata, aplikasi HP: sesuai memo bagian 10.
