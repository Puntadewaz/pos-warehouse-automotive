import { Prisma, type CustomerType, type PaymentTerm } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api";
import { todayWibDate, wibDateCompact } from "@/lib/time";
import { getDefaultWarehouseId, lockParts, stockByPart } from "@/services/stock";

export type SaleInput = {
  idempotencyKey: string;
  customerId: string;
  paymentTerm: PaymentTerm;
  dueDate: Date | null;
  lines: { partId: string; qty: number }[];
  actorId?: string | null;
};

export type SaleResult = {
  id: string;
  number: string;
  customerName: string;
  customerType: CustomerType;
  paymentTerm: PaymentTerm;
  dueDate: string | null;
  total: number;
  lineCount: number;
  replayed: boolean;
};

const PRICE_BY_TYPE: Record<CustomerType, "priceRetail" | "priceWorkshop" | "priceWholesale"> = {
  RETAIL: "priceRetail",
  WORKSHOP: "priceWorkshop",
  WHOLESALE: "priceWholesale",
};

/**
 * Membuat nota penjualan. Dalam satu transaksi:
 * - mengunci part, mengecek stok, dan menolak jika stok tidak cukup
 * - harga mengikuti jenis pembeli
 * - stok berkurang lewat movement SALE
 * - nota tunai langsung tercatat lunas; nota tempo wajib punya jatuh tempo
 */
export async function createSale(input: SaleInput): Promise<SaleResult> {
  if (input.paymentTerm === "CREDIT") {
    if (!input.dueDate) throw new AppError(400, "VALIDATION_FAILED", "Nota tempo wajib punya tanggal jatuh tempo", { dueDate: ["Wajib diisi untuk nota tempo"] });
    if (input.dueDate < todayWibDate()) throw new AppError(400, "VALIDATION_FAILED", "Jatuh tempo tidak boleh sebelum hari ini", { dueDate: ["Tanggal sudah lewat"] });
  }

  const existing = await db.invoice.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    include: { customer: true, lines: true },
  });
  if (existing) return toResult(existing, true);

  const warehouseId = await getDefaultWarehouseId();

  return db.$transaction(
    async (tx) => {
      const customer = await tx.customer.findUnique({ where: { id: input.customerId } });
      if (!customer) throw new AppError(404, "NOT_FOUND", "Pelanggan tidak ditemukan");

      const partIds = input.lines.map((l) => l.partId);
      await lockParts(tx, partIds);

      const parts = await tx.part.findMany({ where: { id: { in: partIds } } });
      const partById = new Map(parts.map((p) => [p.id, p]));
      const missing = partIds.filter((id) => !partById.has(id));
      if (missing.length > 0) throw new AppError(404, "NOT_FOUND", "Ada part yang tidak ditemukan");

      const stock = await stockByPart(tx, warehouseId, partIds);
      const shortages = input.lines
        .map((line) => ({
          partId: line.partId,
          name: partById.get(line.partId)!.name,
          requested: line.qty,
          available: Math.max(stock.get(line.partId) ?? 0, 0),
        }))
        .filter((l) => l.requested > l.available);
      if (shortages.length > 0) {
        throw new AppError(409, "INSUFFICIENT_STOCK", "Stok tidak cukup untuk sebagian barang", undefined, shortages);
      }

      const priceKey = PRICE_BY_TYPE[customer.type];
      const lines = input.lines.map((line) => {
        const part = partById.get(line.partId)!;
        const unitPrice = part[priceKey];
        return {
          partId: part.id,
          qty: line.qty,
          unitPrice,
          unitCost: part.costPrice,
          lineTotal: unitPrice * line.qty,
          partName: part.name,
        };
      });
      const total = lines.reduce((sum, l) => sum + l.lineTotal, 0);

      const seq = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('invoice_number_seq') AS nextval`;
      const number = `INV-${wibDateCompact()}-${String(seq[0].nextval).padStart(6, "0")}`;

      const invoice = await tx.invoice.create({
        data: {
          number,
          idempotencyKey: input.idempotencyKey,
          warehouseId,
          customerId: customer.id,
          customerType: customer.type,
          paymentTerm: input.paymentTerm,
          dueDate: input.paymentTerm === "CREDIT" ? input.dueDate : null,
          total,
          lines: {
            create: lines.map((l) => ({
              partId: l.partId,
              qty: l.qty,
              unitPrice: l.unitPrice,
              unitCost: l.unitCost,
              lineTotal: l.lineTotal,
            })),
          },
        },
        include: { customer: true, lines: true },
      });

      await tx.stockMovement.createMany({
        data: lines.map((l) => ({
          warehouseId,
          partId: l.partId,
          type: "SALE",
          qty: -l.qty,
          unitCost: l.unitCost,
          reason: `Penjualan ${number}`,
          invoiceId: invoice.id,
          createdById: input.actorId ?? null,
        })),
      });

      if (input.paymentTerm === "CASH") {
        await tx.payment.create({
          data: { invoiceId: invoice.id, amount: total, method: "CASH", note: "Pembayaran tunai saat nota dibuat" },
        });
      }

      return toResult(invoice, false);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
}

function toResult(
  invoice: { id: string; number: string; customer: { name: string; type: CustomerType }; customerType: CustomerType; paymentTerm: PaymentTerm; dueDate: Date | null; total: number; lines: unknown[] },
  replayed: boolean,
): SaleResult {
  return {
    id: invoice.id,
    number: invoice.number,
    customerName: invoice.customer.name,
    customerType: invoice.customerType,
    paymentTerm: invoice.paymentTerm,
    dueDate: invoice.dueDate ? invoice.dueDate.toISOString().slice(0, 10) : null,
    total: invoice.total,
    lineCount: invoice.lines.length,
    replayed,
  };
}

export async function listRecentSales(limit = 30) {
  return db.invoice.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.min(limit, 100),
    include: { customer: { select: { name: true } }, payments: { select: { amount: true } } },
  });
}

/**
 * Membatalkan nota yang sudah disimpan dan mengembalikan stok lewat movement IN yang terhubung ke nota.
 * Aturan: nota tempo yang sudah punya pembayaran tidak bisa dibatalkan. Nota tunai bisa dibatalkan.
 * Pembayaran lama tidak dihapus, supaya jejak audit tetap ada. Nota dibatalkan tidak punya piutang.
 */
export async function cancelSale(input: { invoiceId: string; actorId: string }) {
  const warehouseId = await getDefaultWarehouseId();
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${input.invoiceId} FOR UPDATE`;
    const invoice = await tx.invoice.findUnique({
      where: { id: input.invoiceId },
      include: { payments: { select: { id: true } } },
    });
    if (!invoice) throw new AppError(404, "NOT_FOUND", "Nota tidak ditemukan");
    if (invoice.cancelledAt) throw new AppError(409, "INVALID_STATE", "Nota sudah dibatalkan");
    if (invoice.paymentTerm === "CREDIT" && invoice.payments.length > 0) {
      throw new AppError(409, "INVALID_STATE", "Nota tempo yang sudah ada pembayaran tidak bisa dibatalkan");
    }

    const sold = await tx.stockMovement.findMany({
      where: { invoiceId: invoice.id, type: "SALE" },
      select: { partId: true, qty: true, unitCost: true },
    });
    await lockParts(tx, sold.map((m) => m.partId));
    await tx.stockMovement.createMany({
      data: sold.map((m) => ({
        warehouseId,
        partId: m.partId,
        type: "IN" as const,
        qty: -m.qty,
        unitCost: m.unitCost,
        reason: `Pembatalan nota ${invoice.number}`,
        invoiceId: invoice.id,
        createdById: input.actorId,
      })),
    });
    await tx.invoice.update({
      where: { id: invoice.id },
      data: { cancelledAt: new Date(), cancelledById: input.actorId },
    });
    return { number: invoice.number, restoredLines: sold.length };
  });
}
