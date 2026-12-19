import { db } from "@/lib/db";
import { startOfTodayWib } from "@/lib/time";
import { getDefaultWarehouseId, stockByPart } from "@/services/stock";
import { dueSoonTotals, receivableTotals } from "@/services/receivables";

/**
 * Target penjualan harian untuk bar KPI. Nilai dari mockup `design/redesign/02-dashboard.png` (placeholder demo),
 * belum ada sumber target di data. Ganti bila founder sudah punya angka resmi.
 */
export const DAILY_SALES_TARGET = 12_500_000;

export type LowStockPart = { id: string; name: string; rack: string; stock: number; minStock: number };

/** Saran jumlah pesan ulang: dua kali stok minimum dikurangi stok sekarang. */
export function reorderQty(stock: number, minStock: number): number {
  return minStock * 2 - stock;
}

/** Part yang stoknya di bawah atau sama dengan minimum, paling mendesak di urutan pertama. */
export async function listLowStock(): Promise<LowStockPart[]> {
  const warehouseId = await getDefaultWarehouseId();
  const parts = await db.part.findMany({ where: { minStock: { gt: 0 } }, select: { id: true, name: true, rack: true, minStock: true } });
  const stock = await stockByPart(db, warehouseId, parts.map((p) => p.id));
  return parts
    .map((p) => ({ id: p.id, name: p.name, rack: p.rack, stock: stock.get(p.id) ?? 0, minStock: p.minStock }))
    .filter((p) => p.stock <= p.minStock)
    .sort((a, b) => a.stock - a.minStock - (b.stock - b.minStock));
}

export async function getDashboard() {
  const [salesAgg, lowStockAll, receivables, dueSoon] = await Promise.all([
    db.invoice.aggregate({
      where: { createdAt: { gte: startOfTodayWib() } },
      _sum: { total: true },
      _count: { _all: true },
    }),
    listLowStock(),
    receivableTotals(),
    dueSoonTotals(14),
  ]);

  return {
    salesToday: { total: salesAgg._sum.total ?? 0, count: salesAgg._count._all },
    lowStockCount: lowStockAll.length,
    lowStock: lowStockAll.slice(0, 10),
    receivables,
    dueSoon,
  };
}
