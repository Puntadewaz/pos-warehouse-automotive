-- Expand: kolom baru nullable, aman untuk data lama (baris lama tetap NULL).
-- Rollback: DROP INDEX "StockMovement_idempotencyKey_key"; ALTER TABLE "StockMovement" DROP COLUMN "idempotencyKey";
ALTER TABLE "StockMovement" ADD COLUMN "idempotencyKey" TEXT;

-- Unique index: PostgreSQL mengizinkan banyak NULL, jadi movement tanpa kunci tidak bentrok.
CREATE UNIQUE INDEX "StockMovement_idempotencyKey_key" ON "StockMovement"("idempotencyKey");
