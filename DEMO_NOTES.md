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
| `ANTHROPIC_API_KEY` | kosong | Ya | Isi sendiri. Kosong = pencarian AI nonaktif |

`.env` sudah di-ignore git (`.env*`) dan tidak ikut di-commit. Jangan menaruh kunci API di `.env.example`.

### Pencarian AI tanpa kunci

Kalau `ANTHROPIC_API_KEY` kosong, `/api/ai/search` mengembalikan `503 AI_NOT_CONFIGURED` dengan pesan "Pencarian AI belum aktif". Halaman menampilkan pesan itu dengan tautan "Cari biasa" (ke `/parts`). Tidak ada error halaman.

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
| Pencarian AI (bahasa biasa) | Tanpa kunci: jalan sebagai "belum aktif" + "Cari biasa". Dengan kunci: **belum diuji live** | Model: `claude-haiku-5-5`. Lihat bagian "Pencarian AI tanpa kunci" |
| Paket Pintar (contoh tampilan) | Statis | `/paket-pintar`, diberi label contoh |

## Aturan data

- Stok tidak pernah disimpan sebagai angka yang diubah langsung. Semua perubahan ada di `StockMovement`, stok = jumlah `qty`.
- Uang disimpan sebagai integer rupiah.
- Setiap bisnis punya `warehouseId`; saat ini hanya gudang `UTAMA`.

## Belum ada / di luar demo

- URL publik (Vercel + Neon/Supabase) belum dibuat: butuh akun dan kredensial.
- Uji AI langsung belum dilakukan: butuh `ANTHROPIC_API_KEY`.
- Desain visual (Dela) dan QA (Chika) belum dinilai di sini.
- Retur, pindah data dari Excel, barcode, PO, pajak, FIFO/rata-rata, aplikasi HP: sesuai memo bagian 10.
