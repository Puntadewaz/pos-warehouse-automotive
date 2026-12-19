-- Expand-only: kolom nullable baru. Data lama tetap NULL dan tampil "–".
-- Rollback: ALTER TABLE "StockMovement" DROP CONSTRAINT "StockMovement_createdById_fkey"; ALTER TABLE "StockMovement" DROP COLUMN "createdById";

-- AlterTable
ALTER TABLE "StockMovement" ADD COLUMN "createdById" TEXT;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
