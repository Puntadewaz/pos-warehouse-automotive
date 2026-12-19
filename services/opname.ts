import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api";
import { getDefaultWarehouseId, lockParts, stockByPart } from "@/services/stock";

export type OpnameLineInput = { partId: string; countedQty: number; reason: string | null };

export type OpnameLineResult = {
  partId: string;
  partName: string;
  rack: string;
  systemQty: number;
  countedQty: number;
  diffQty: number;
  unitCost: number;
  diffValue: number;
  reason: string | null;
};

/**
 * Stok opname: stok sistem dibandingkan hasil hitung. Selisih dicatat sebagai
 * ADJUSTMENT (wajib ada alasan) dan dinilai dalam rupiah memakai harga modal.
 */
export async function createOpname(input: { idempotencyKey: string; note: string | null; lines: OpnameLineInput[]; actorId?: string | null }) {
  const existing = await db.stockOpname.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return { id: existing.id, replayed: true, lines: [] as OpnameLineResult[] };

  const warehouseId = await getDefaultWarehouseId();
  const partIds = input.lines.map((l) => l.partId);

  return db.$transaction(async (tx) => {
    await lockParts(tx, partIds);
    const parts = await tx.part.findMany({ where: { id: { in: partIds } } });
    if (parts.length !== new Set(partIds).size) throw new AppError(404, "NOT_FOUND", "Ada part yang tidak ditemukan");
    const partById = new Map(parts.map((p) => [p.id, p]));
    const system = await stockByPart(tx, warehouseId, partIds);

    const missingReason: Record<string, string[]> = {};
    for (const line of input.lines) {
      const diff = line.countedQty - (system.get(line.partId) ?? 0);
      if (diff !== 0 && (!line.reason || line.reason.trim().length < 3)) {
        missingReason[line.partId] = ["Alasan wajib diisi untuk selisih"];
      }
    }
    if (Object.keys(missingReason).length > 0) {
      throw new AppError(422, "ADJUSTMENT_REASON_REQUIRED", "Ada selisih tanpa alasan", missingReason);
    }

    const opname = await tx.stockOpname.create({
      data: { idempotencyKey: input.idempotencyKey, warehouseId, note: input.note },
    });

    const results: OpnameLineResult[] = [];
    for (const line of input.lines) {
      const part = partById.get(line.partId)!;
      const systemQty = system.get(line.partId) ?? 0;
      const diffQty = line.countedQty - systemQty;
      if (diffQty !== 0) {
        await tx.stockMovement.create({
          data: {
            warehouseId,
            partId: part.id,
            type: "ADJUSTMENT",
            qty: diffQty,
            unitCost: part.costPrice,
            reason: line.reason!.trim(),
            opnameId: opname.id,
            createdById: input.actorId ?? null,
          },
        });
      }
      results.push({
        partId: part.id,
        partName: part.name,
        rack: part.rack,
        systemQty,
        countedQty: line.countedQty,
        diffQty,
        unitCost: part.costPrice,
        diffValue: diffQty * part.costPrice,
        reason: diffQty !== 0 ? line.reason!.trim() : null,
      });
    }
    return { id: opname.id, replayed: false, lines: results };
  });
}

export async function listStockMovements(filter: { partId?: string; limit?: number }) {
  return db.stockMovement.findMany({
    where: filter.partId ? { partId: filter.partId } : {},
    orderBy: { createdAt: "desc" },
    take: Math.min(filter.limit ?? 100, 300),
    include: { part: { select: { name: true, rack: true } } },
  });
}

/**
 * Barang masuk (pembelian/penerimaan) sebagai movement IN dengan alasan.
 * Idempoten: kunci yang sama (retry, dobel klik) mengembalikan movement yang sudah ada
 * dan tidak menambah stok lagi. Race antar-request dijaga unique index di database.
 */
export async function recordStockIn(input: { idempotencyKey: string; partId: string; qty: number; reason: string; actorId?: string | null }) {
  const existing = await db.stockMovement.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return { id: existing.id, replayed: true };

  const warehouseId = await getDefaultWarehouseId();
  try {
    return await db.$transaction(async (tx) => {
      await lockParts(tx, [input.partId]);
      const part = await tx.part.findUnique({ where: { id: input.partId } });
      if (!part) throw new AppError(404, "NOT_FOUND", "Part tidak ditemukan");
      const movement = await tx.stockMovement.create({
        data: {
          warehouseId,
          partId: part.id,
          type: "IN",
          qty: input.qty,
          unitCost: part.costPrice,
          reason: input.reason.trim(),
          idempotencyKey: input.idempotencyKey,
          createdById: input.actorId ?? null,
        },
      });
      return { id: movement.id, replayed: false };
    });
  } catch (error) {
    // Request kedua dengan kunci sama yang kalah balapan: unique index menolak insert-nya.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const winner = await db.stockMovement.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (winner) return { id: winner.id, replayed: true };
    }
    throw error;
  }
}

export type MovementTypeFilter = "IN" | "SALE" | "ADJUSTMENT";
export type MovementHistoryFilter = { type?: MovementTypeFilter; q?: string; since?: Date; limit?: number };

export type MovementHistoryRow = {
  id: string;
  createdAt: Date;
  type: "IN" | "SALE" | "ADJUSTMENT";
  qty: number;
  reason: string | null;
  partName: string;
  rack: string;
  balanceAfter: number;
  reference: string;
  actorName: string | null;
};

/**
 * Riwayat stok untuk layar dan ekspor CSV. Hanya membaca.
 * Saldo setelah tiap baris = stok sekarang dikurangi jumlah qty movement yang lebih baru (urutan createdAt, id).
 */
export async function listMovementHistory(filter: MovementHistoryFilter): Promise<MovementHistoryRow[]> {
  const warehouseId = await getDefaultWarehouseId();
  const where: Prisma.StockMovementWhereInput = { warehouseId };
  if (filter.type) where.type = filter.type;
  if (filter.since) where.createdAt = { gte: filter.since };
  const q = filter.q?.trim();
  if (q) {
    where.part = {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { rack: { contains: q, mode: "insensitive" } },
      ],
    };
  }

  const rows = await db.stockMovement.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: Math.min(filter.limit ?? 200, 1000),
    include: { part: { select: { name: true, rack: true } }, createdBy: { select: { name: true } } },
  });
  if (rows.length === 0) return [];

  const partIds = [...new Set(rows.map((r) => r.partId))];
  const oldest = rows[rows.length - 1].createdAt;
  const invoiceIds = rows.map((r) => r.invoiceId).filter((id): id is string => id !== null);
  const [stockNow, newer, invoices] = await Promise.all([
    stockByPart(db, warehouseId, partIds),
    db.stockMovement.findMany({
      where: { warehouseId, partId: { in: partIds }, createdAt: { gte: oldest } },
      select: { id: true, partId: true, qty: true, createdAt: true },
    }),
    invoiceIds.length > 0
      ? db.invoice.findMany({ where: { id: { in: invoiceIds } }, select: { id: true, number: true } })
      : Promise.resolve([]),
  ]);
  const invoiceNumber = new Map(invoices.map((inv) => [inv.id, inv.number]));

  return rows.map((row) => {
    const isNewer = (m: { createdAt: Date; id: string }) =>
      m.createdAt > row.createdAt || (m.createdAt.getTime() === row.createdAt.getTime() && m.id > row.id);
    const newerQty = newer
      .filter((m) => m.partId === row.partId && isNewer(m))
      .reduce((sum, m) => sum + m.qty, 0);
    const reference =
      row.type === "SALE"
        ? (row.invoiceId ? invoiceNumber.get(row.invoiceId) : undefined) ?? "Penjualan"
        : row.type === "ADJUSTMENT"
          ? row.opnameId ? `Opname ${row.opnameId.slice(0, 8)}` : "Penyesuaian"
          : "Barang masuk";
    return {
      id: row.id,
      createdAt: row.createdAt,
      type: row.type,
      qty: row.qty,
      reason: row.reason,
      partName: row.part.name,
      rack: row.part.rack,
      balanceAfter: (stockNow.get(row.partId) ?? 0) - newerQty,
      reference,
      actorName: row.createdBy?.name ?? null,
    };
  });
}
