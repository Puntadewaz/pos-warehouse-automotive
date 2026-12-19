import { db } from "@/lib/db";
import { formatRupiah } from "@/lib/money";
import { compareText } from "@/lib/text";
import { formatDateIdShort, todayWibDate } from "@/lib/time";
import { outstandingByInvoice } from "@/services/receivables";
import { listLowStock, reorderQty } from "@/services/dashboard";

/**
 * Data contoh untuk tiga fitur Paket Pintar. Semua membaca data seed yang sudah ada.
 * Tidak memanggil layanan AI dan tidak menulis apa pun ke database.
 */

export type DunningInvoice = {
  number: string;
  outstanding: number;
  /** "YYYY-MM-DD" */
  dueDate: string | null;
  overdue: boolean;
};

export type DunningDraft = {
  customerId: string;
  customerName: string;
  totalOutstanding: number;
  overdueTotal: number;
  invoices: DunningInvoice[];
  message: string;
};

export type StockAlert = {
  partId: string;
  partName: string;
  rack: string;
  diffQty: number;
  diffValue: number;
  adjustmentCount: number;
  reasons: string[];
};

export type ReorderSuggestion = {
  partId: string;
  partName: string;
  rack: string;
  stock: number;
  minStock: number;
  suggestQty: number;
};

const MAX_DRAFTS = 5;
const MAX_ALERTS = 10;
const MAX_SUGGESTIONS = 10;

function sumBy<T>(rows: T[], pick: (row: T) => number): number {
  return rows.reduce((total, row) => total + pick(row), 0);
}

/** Teks pesan tagihan. Hanya menyebut "lewat jatuh tempo" bila memang sudah lewat. */
export function buildDunningMessage(customerName: string, invoices: DunningInvoice[], total: number): string {
  const lines = invoices.map((inv) => {
    const due = inv.dueDate ? formatDateIdShort(new Date(inv.dueDate)) : null;
    let status: string;
    if (inv.overdue) status = due ? `sudah lewat jatuh tempo ${due}` : "sudah lewat jatuh tempo";
    else status = due ? `jatuh tempo ${due}` : "belum ada tanggal jatuh tempo";
    return `- Nota ${inv.number}: ${formatRupiah(inv.outstanding)}, ${status}`;
  });
  return [
    `Halo ${customerName},`,
    "",
    "Mohon dicek sisa tagihan toko kami:",
    ...lines,
    "",
    `Total sisa tagihan: ${formatRupiah(total)}.`,
    "",
    "Terima kasih.",
  ].join("\n");
}

/** Draf pesan WA penagihan untuk bengkel yang masih punya sisa tagihan. */
export async function dunningDrafts(limit: number = MAX_DRAFTS): Promise<DunningDraft[]> {
  const today = todayWibDate();
  const open = (await outstandingByInvoice()).filter((inv) => inv.outstanding > 0);
  const customerIds = [...new Set(open.map((inv) => inv.customerId))];
  const workshops = await db.customer.findMany({
    where: { id: { in: customerIds }, type: "WORKSHOP" },
    select: { id: true, name: true },
  });
  const nameById = new Map(workshops.map((c) => [c.id, c.name]));

  const invoicesByCustomer = new Map<string, DunningInvoice[]>();
  for (const inv of open) {
    if (!nameById.has(inv.customerId)) continue;
    const list = invoicesByCustomer.get(inv.customerId) ?? [];
    list.push({
      number: inv.number,
      outstanding: inv.outstanding,
      dueDate: inv.dueDate ? inv.dueDate.toISOString().slice(0, 10) : null,
      overdue: Boolean(inv.dueDate && inv.dueDate < today),
    });
    invoicesByCustomer.set(inv.customerId, list);
  }

  const drafts: DunningDraft[] = [...invoicesByCustomer].map(([customerId, invoices]) => {
    invoices.sort((a, b) => compareText(a.dueDate ?? "", b.dueDate ?? "") || compareText(a.number, b.number));
    const customerName = nameById.get(customerId) ?? "";
    const totalOutstanding = sumBy(invoices, (inv) => inv.outstanding);
    const overdueTotal = sumBy(
      invoices.filter((inv) => inv.overdue),
      (inv) => inv.outstanding,
    );
    return {
      customerId,
      customerName,
      totalOutstanding,
      overdueTotal,
      invoices,
      message: buildDunningMessage(customerName, invoices, totalOutstanding),
    };
  });

  drafts.sort(
    (a, b) =>
      b.overdueTotal - a.overdueTotal || b.totalOutstanding - a.totalOutstanding || compareText(a.customerName, b.customerName),
  );
  return drafts.slice(0, limit);
}

/** Part yang punya selisih opname (ADJUSTMENT), dikelompokkan per part. Diurut dari nilai selisih terbesar. */
export async function stockAlerts(limit: number = MAX_ALERTS): Promise<StockAlert[]> {
  const rows = await db.stockMovement.findMany({
    where: { type: "ADJUSTMENT" },
    select: { partId: true, qty: true, unitCost: true, reason: true, part: { select: { name: true, rack: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: 500,
  });

  const byPart = new Map<string, StockAlert>();
  for (const row of rows) {
    const alert = byPart.get(row.partId) ?? {
      partId: row.partId,
      partName: row.part.name,
      rack: row.part.rack,
      diffQty: 0,
      diffValue: 0,
      adjustmentCount: 0,
      reasons: [],
    };
    alert.diffQty += row.qty;
    alert.diffValue += row.qty * row.unitCost;
    alert.adjustmentCount += 1;
    if (row.reason && !alert.reasons.includes(row.reason)) alert.reasons.push(row.reason);
    byPart.set(row.partId, alert);
  }

  return [...byPart.values()]
    .filter((alert) => alert.diffQty !== 0)
    .sort((a, b) => Math.abs(b.diffValue) - Math.abs(a.diffValue) || compareText(a.partName, b.partName))
    .slice(0, limit);
}

/** Saran pesan ulang: sampai dua kali stok minimum. Rumus sederhana untuk contoh tampilan. */
export async function reorderSuggestions(limit: number = MAX_SUGGESTIONS): Promise<ReorderSuggestion[]> {
  const lowStock = await listLowStock();
  return lowStock.slice(0, limit).map((part) => ({
    partId: part.id,
    partName: part.name,
    rack: part.rack,
    stock: part.stock,
    minStock: part.minStock,
    suggestQty: reorderQty(part.stock, part.minStock),
  }));
}
