-- Expand-only: kolom nullable baru di Invoice. Nota lama tetap NULL (belum dibatalkan).
-- Rollback: ALTER TABLE "Invoice" DROP CONSTRAINT "Invoice_cancelledById_fkey"; ALTER TABLE "Invoice" DROP COLUMN "cancelledById", DROP COLUMN "cancelledAt";

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN "cancelledAt" TIMESTAMP(3),
ADD COLUMN "cancelledById" TEXT;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
