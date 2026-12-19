import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api";

export type Db = PrismaClient | Prisma.TransactionClient;

export const DEFAULT_WAREHOUSE_CODE = "UTAMA";

/**
 * Stok TIDAK pernah disimpan sebagai angka yang diubah langsung.
 * Stok saat ini = jumlah qty di stock_movements. Semua perubahan lewat fungsi ini.
 */
export async function getDefaultWarehouseId(client: Db = db): Promise<string> {
  const warehouse = await client.warehouse.findUnique({ where: { code: DEFAULT_WAREHOUSE_CODE }, select: { id: true } });
  if (!warehouse) {
    throw new AppError(500, "INTERNAL_ERROR", "Gudang utama belum dibuat. Jalankan seed.");
  }
  return warehouse.id;
}

export async function stockByPart(client: Db, warehouseId: string, partIds?: string[]): Promise<Map<string, number>> {
  const rows = await client.stockMovement.groupBy({
    by: ["partId"],
    where: { warehouseId, ...(partIds ? { partId: { in: partIds } } : {}) },
    _sum: { qty: true },
  });
  return new Map(rows.map((row) => [row.partId, row._sum.qty ?? 0]));
}

/**
 * Mengunci baris Part (urut berdasarkan id agar tidak deadlock) sebelum membaca/mengubah stok.
 * Dipanggil di dalam transaksi untuk mencegah overselling dan stok opname yang bertabrakan.
 */
export async function lockParts(tx: Prisma.TransactionClient, partIds: string[]): Promise<void> {
  const sorted = [...new Set(partIds)].sort();
  if (sorted.length === 0) return;
  await tx.$queryRaw`SELECT id FROM "Part" WHERE id IN (${Prisma.join(sorted)}) ORDER BY id FOR UPDATE`;
}

export function normalizePartNumber(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
