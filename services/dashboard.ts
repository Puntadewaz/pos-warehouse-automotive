import { db } from "@/lib/db";
import { startOfTodayWib } from "@/lib/time";
import { getDefaultWarehouseId, stockByPart } from "@/services/stock";
import { receivableTotals } from "@/services/receivables";

export async function getDashboard() {
  const warehouseId = await getDefaultWarehouseId();
  const [salesAgg, parts, receivables] = await Promise.all([
    db.invoice.aggregate({
      where: { createdAt: { gte: startOfTodayWib() } },
      _sum: { total: true },
      _count: { _all: true },
    }),
    db.part.findMany({ where: { minStock: { gt: 0 } }, select: { id: true, name: true, rack: true, minStock: true } }),
    receivableTotals(),
  ]);

  const stock = await stockByPart(db, warehouseId, parts.map((p) => p.id));
  const lowStockAll = parts
    .map((p) => ({ id: p.id, name: p.name, rack: p.rack, stock: stock.get(p.id) ?? 0, minStock: p.minStock }))
    .filter((p) => p.stock <= p.minStock)
    .sort((a, b) => a.stock - a.minStock - (b.stock - b.minStock));

  return {
    salesToday: { total: salesAgg._sum.total ?? 0, count: salesAgg._count._all },
    lowStockCount: lowStockAll.length,
    lowStock: lowStockAll.slice(0, 10),
    receivables,
  };
}
