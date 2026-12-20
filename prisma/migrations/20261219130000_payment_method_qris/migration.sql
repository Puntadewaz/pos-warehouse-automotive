-- Expand-only: menambah nilai enum baru. Pembayaran lama tidak berubah.
-- Rollback: Postgres tidak bisa menghapus nilai enum langsung. Jika belum ada baris QRIS,
-- buat ulang tipe tanpa QRIS (CREATE TYPE baru, ALTER COLUMN ... USING, DROP TYPE lama, RENAME).

-- AlterEnum
ALTER TYPE "PaymentMethod" ADD VALUE 'QRIS';
