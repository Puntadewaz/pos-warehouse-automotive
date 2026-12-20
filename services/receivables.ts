import { Prisma, type PaymentMethod } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api";
import { addDays, parseDateOnly, todayWibDate, wibDateOnly } from "@/lib/time";

export type ReceivableRow = {
  customerId: string;
  customerName: string;
  outstanding: number;
  overdue: number;
  openInvoices: number;
  oldestDueDate: string | null;
};

/** Sisa tagihan per nota tempo = total - jumlah pembayaran. */
export async function outstandingByInvoice(invoiceIds?: string[]) {
  const invoices = await db.invoice.findMany({
    // Nota yang dibatalkan tidak punya piutang.
    where: { paymentTerm: "CREDIT", cancelledAt: null, ...(invoiceIds ? { id: { in: invoiceIds } } : {}) },
    select: { id: true, total: true, dueDate: true, customerId: true, number: true, createdAt: true },
  });
  const paid = await db.payment.groupBy({
    by: ["invoiceId"],
    where: { invoiceId: { in: invoices.map((i) => i.id) } },
    _sum: { amount: true },
  });
  const paidById = new Map(paid.map((p) => [p.invoiceId, p._sum.amount ?? 0]));
  return invoices.map((inv) => ({
    ...inv,
    paid: paidById.get(inv.id) ?? 0,
    outstanding: inv.total - (paidById.get(inv.id) ?? 0),
  }));
}

/** Saldo piutang per pelanggan (umumnya bengkel dan grosir). */
export async function receivablesByCustomer(): Promise<ReceivableRow[]> {
  const today = todayWibDate();
  const invoices = (await outstandingByInvoice()).filter((i) => i.outstanding > 0);
  const byCustomer = new Map<string, ReceivableRow>();

  for (const inv of invoices) {
    const row =
      byCustomer.get(inv.customerId) ??
      { customerId: inv.customerId, customerName: "", outstanding: 0, overdue: 0, openInvoices: 0, oldestDueDate: null };
    row.outstanding += inv.outstanding;
    row.openInvoices += 1;
    if (inv.dueDate && inv.dueDate < today) row.overdue += inv.outstanding;
    if (inv.dueDate) {
      const due = inv.dueDate.toISOString().slice(0, 10);
      if (!row.oldestDueDate || due < row.oldestDueDate) row.oldestDueDate = due;
    }
    byCustomer.set(inv.customerId, row);
  }

  const customers = await db.customer.findMany({
    where: { id: { in: [...byCustomer.keys()] } },
    select: { id: true, name: true },
  });
  for (const c of customers) {
    const row = byCustomer.get(c.id);
    if (row) row.customerName = c.name;
  }
  return [...byCustomer.values()].sort((a, b) => b.outstanding - a.outstanding);
}

export async function receivableTotals() {
  const today = todayWibDate();
  const invoices = (await outstandingByInvoice()).filter((i) => i.outstanding > 0);
  return {
    totalOutstanding: invoices.reduce((s, i) => s + i.outstanding, 0),
    totalOverdue: invoices.filter((i) => i.dueDate && i.dueDate < today).reduce((s, i) => s + i.outstanding, 0),
    openInvoices: invoices.length,
  };
}

/** Sisa tagihan yang jatuh tempo dari hari ini sampai `days` hari ke depan (hanya baca, tidak mengubah saldo). */
export async function dueSoonTotals(days = 14) {
  const today = todayWibDate();
  const until = addDays(today, days);
  const invoices = (await outstandingByInvoice()).filter(
    (i) => i.outstanding > 0 && i.dueDate !== null && i.dueDate >= today && i.dueDate <= until,
  );
  return {
    totalDueSoon: invoices.reduce((s, i) => s + i.outstanding, 0),
    customersDueSoon: new Set(invoices.map((i) => i.customerId)).size,
  };
}

export type DueState = "LUNAS" | "OVERDUE" | "DUE_SOON" | "LATER" | "NO_DUE_DATE";

export type ReceivableInvoice = {
  id: string;
  number: string;
  /** Tanggal nota (WIB) "YYYY-MM-DD". Batas bawah tanggal bayar. */
  issuedOn: string;
  dueDate: string | null;
  outstanding: number;
  overdue: boolean;
};

/** Baris "Saldo per bengkel": termasuk bengkel yang sudah lunas (saldo 0) agar filter Lunas bisa menampilkannya. */
export type ReceivableAccount = {
  customerId: string;
  customerName: string;
  outstanding: number;
  overdue: number;
  openInvoices: ReceivableInvoice[];
  oldestInvoiceNumber: string | null;
  oldestDueDate: string | null;
  /** Status berdasarkan nota tertua yang belum lunas. Negatif = sudah lewat jatuh tempo. */
  dueState: DueState;
  dueInDays: number | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Daftar saldo per bengkel untuk layar Piutang. Hanya membaca; memakai rumus sisa tagihan
 * yang sama dengan receivablesByCustomer. Diurutkan: jatuh tempo paling dekat dulu, lunas di bawah.
 */
export async function receivableAccounts(): Promise<ReceivableAccount[]> {
  const today = todayWibDate();
  const invoices = await outstandingByInvoice();
  const byCustomer = new Map<string, typeof invoices>();
  for (const inv of invoices) {
    const list = byCustomer.get(inv.customerId) ?? [];
    list.push(inv);
    byCustomer.set(inv.customerId, list);
  }

  const customers = await db.customer.findMany({
    where: { id: { in: [...byCustomer.keys()] } },
    select: { id: true, name: true },
  });
  const nameById = new Map(customers.map((c) => [c.id, c.name]));

  // Nota tanpa jatuh tempo diurutkan paling akhir.
  const dueTime = (d: Date | null) => (d ? d.getTime() : Number.MAX_SAFE_INTEGER);

  const accounts = [...byCustomer.entries()].map(([customerId, list]): ReceivableAccount => {
    const open = list
      .filter((i) => i.outstanding > 0)
      .sort((a, b) => dueTime(a.dueDate) - dueTime(b.dueDate) || a.createdAt.getTime() - b.createdAt.getTime());
    const outstanding = open.reduce((s, i) => s + i.outstanding, 0);
    const oldest = open[0] ?? null;
    const oldestDue = oldest?.dueDate ?? null;
    const dueInDays = oldestDue ? Math.round((oldestDue.getTime() - today.getTime()) / DAY_MS) : null;

    let dueState: DueState;
    if (!oldest) dueState = "LUNAS";
    else if (dueInDays === null) dueState = "NO_DUE_DATE";
    else if (dueInDays < 0) dueState = "OVERDUE";
    else if (dueInDays <= 14) dueState = "DUE_SOON";
    else dueState = "LATER";

    return {
      customerId,
      customerName: nameById.get(customerId) ?? "",
      outstanding,
      overdue: open.filter((i) => i.dueDate && i.dueDate < today).reduce((s, i) => s + i.outstanding, 0),
      openInvoices: open.map((i) => ({
        id: i.id,
        number: i.number,
        issuedOn: wibDateOnly(i.createdAt),
        dueDate: i.dueDate ? i.dueDate.toISOString().slice(0, 10) : null,
        outstanding: i.outstanding,
        overdue: Boolean(i.dueDate && i.dueDate < today),
      })),
      oldestInvoiceNumber: oldest?.number ?? null,
      oldestDueDate: oldestDue ? oldestDue.toISOString().slice(0, 10) : null,
      dueState,
      dueInDays,
    };
  });

  return accounts.sort(
    (a, b) => (a.oldestDueDate ?? "9999").localeCompare(b.oldestDueDate ?? "9999") || b.outstanding - a.outstanding,
  );
}

export async function customerReceivableDetail(customerId: string) {
  const customer = await db.customer.findUnique({ where: { id: customerId }, select: { id: true, name: true, type: true, phone: true } });
  if (!customer) throw new AppError(404, "NOT_FOUND", "Pelanggan tidak ditemukan");
  const today = todayWibDate();
  const invoices = (await outstandingByInvoice()).filter((i) => i.customerId === customerId);
  const detailed = await db.invoice.findMany({
    where: { id: { in: invoices.map((i) => i.id) } },
    orderBy: { createdAt: "asc" },
    include: { payments: { orderBy: { paidAt: "asc" }, select: { id: true, amount: true, method: true, paidAt: true } } },
  });
  const outById = new Map(invoices.map((i) => [i.id, i.outstanding]));
  return {
    customer,
    invoices: detailed.map((inv) => ({
      id: inv.id,
      number: inv.number,
      createdAt: inv.createdAt.toISOString(),
      dueDate: inv.dueDate ? inv.dueDate.toISOString().slice(0, 10) : null,
      total: inv.total,
      outstanding: outById.get(inv.id) ?? 0,
      overdue: Boolean(inv.dueDate && inv.dueDate < today && (outById.get(inv.id) ?? 0) > 0),
      payments: inv.payments.map((p) => ({ ...p, paidAt: p.paidAt.toISOString() })),
    })),
  };
}

export type PaymentInput = {
  idempotencyKey: string;
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  /** Tanggal bayar "YYYY-MM-DD" (WIB). Null berarti sekarang. */
  paidOn?: string | null;
  note: string | null;
};

/**
 * Tanggal bayar yang diisi kasir. Tidak boleh di masa depan dan tidak boleh
 * sebelum tanggal nota. Mengembalikan null bila sama dengan hari ini (pakai waktu sekarang).
 */
function resolvePaidAt(paidOn: string | null | undefined, invoiceCreatedAt: Date): Date | null {
  if (!paidOn) return null;
  const parsed = parseDateOnly(paidOn);
  if (!parsed) throw new AppError(400, "VALIDATION_FAILED", "Tanggal bayar tidak valid", { paidOn: ["Tanggal tidak valid"] });
  const today = wibDateOnly();
  if (paidOn > today) {
    throw new AppError(400, "VALIDATION_FAILED", "Tanggal bayar tidak boleh di masa depan", { paidOn: ["Melewati hari ini"] });
  }
  if (paidOn < wibDateOnly(invoiceCreatedAt)) {
    throw new AppError(400, "VALIDATION_FAILED", "Tanggal bayar tidak boleh sebelum tanggal nota", { paidOn: ["Sebelum tanggal nota"] });
  }
  if (paidOn === today) return null;
  // 00:00 WIB pada tanggal tersebut.
  return new Date(`${paidOn}T00:00:00+07:00`);
}

/**
 * Bayar sebagian atau lunas. Baris nota dikunci agar dua kasir tidak
 * membayar bersamaan hingga melewati sisa tagihan.
 */
export async function recordPayment(input: PaymentInput) {
  const existing = await db.payment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (existing) return { id: existing.id, replayed: true };

  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Invoice" WHERE id = ${input.invoiceId} FOR UPDATE`;
    const invoice = await tx.invoice.findUnique({ where: { id: input.invoiceId } });
    if (!invoice) throw new AppError(404, "NOT_FOUND", "Nota tidak ditemukan");
    if (invoice.paymentTerm !== "CREDIT") {
      throw new AppError(409, "INVALID_STATE", "Nota tunai tidak memiliki piutang");
    }
    const agg = await tx.payment.aggregate({ where: { invoiceId: invoice.id }, _sum: { amount: true } });
    const outstanding = invoice.total - (agg._sum.amount ?? 0);
    if (outstanding <= 0) throw new AppError(409, "INVALID_STATE", "Nota ini sudah lunas");
    if (input.amount > outstanding) {
      throw new AppError(409, "OVERPAYMENT", "Jumlah bayar melebihi sisa tagihan", undefined, { outstanding });
    }
    const paidAt = resolvePaidAt(input.paidOn, invoice.createdAt);
    const payment = await tx.payment.create({
      data: {
        idempotencyKey: input.idempotencyKey,
        invoiceId: invoice.id,
        amount: input.amount,
        method: input.method,
        note: input.note,
        ...(paidAt ? { paidAt } : {}),
      },
    });
    return { id: payment.id, replayed: false, outstandingAfter: outstanding - input.amount };
  }, {
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    // Waktu tunggu FOR UPDATE pada nota ikut terhitung ke timeout. Default Prisma 5 detik terlalu
    // sempit bila dua kasir membayar nota yang sama bersamaan, sehingga diberi batas eksplisit.
    maxWait: 5_000,
    timeout: 10_000,
  });
}
