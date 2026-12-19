import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { addDays, todayWibDate } from "@/lib/time";
import { createSale } from "@/services/sales";
import { receivableAccounts, recordPayment } from "@/services/receivables";
import { recordStockIn } from "@/services/opname";

async function makeCustomer() {
  return db.customer.create({ data: { name: `Test Akun ${randomUUID().slice(0, 6)}`, type: "WORKSHOP" } });
}

async function makePart() {
  const part = await db.part.create({
    data: {
      name: `Uji Akun ${randomUUID().slice(0, 6)}`,
      category: "MESIN",
      oemNumber: `T-${randomUUID().slice(0, 8)}`,
      partNumberNorm: `T${randomUUID().slice(0, 8)}`.toUpperCase(),
      rack: "TEST-AKUN",
      costPrice: 1000,
      priceRetail: 1500,
      priceWorkshop: 1400,
      priceWholesale: 1300,
      minStock: 0,
    },
  });
  await recordStockIn({ idempotencyKey: randomUUID(), partId: part.id, qty: 50, reason: "Uji" });
  return part;
}

async function creditSale(customerId: string, partId: string, dueDate: Date) {
  const sale = await createSale({
    idempotencyKey: randomUUID(),
    customerId,
    paymentTerm: "CREDIT",
    dueDate,
    lines: [{ partId, qty: 1 }],
  });
  return db.invoice.findUniqueOrThrow({ where: { number: sale.number } });
}

describe("receivableAccounts", () => {
  test("dueState mengikuti nota tertua yang belum lunas; bengkel lunas tetap muncul dengan saldo 0", async () => {
    const part = await makePart();
    const today = todayWibDate();

    const soon = await makeCustomer();
    const soonInvoice = await creditSale(soon.id, part.id, addDays(today, 14));

    const overdue = await makeCustomer();
    // createSale menolak jatuh tempo lampau; skenario lewat tempo diset langsung di DB (setup test saja).
    const overdueInvoice = await creditSale(overdue.id, part.id, addDays(today, 1));
    await db.invoice.update({ where: { id: overdueInvoice.id }, data: { dueDate: addDays(today, -3) } });

    const paid = await makeCustomer();
    const paidInvoice = await creditSale(paid.id, part.id, addDays(today, 30));
    await recordPayment({ idempotencyKey: randomUUID(), invoiceId: paidInvoice.id, amount: paidInvoice.total, method: "CASH", note: null });

    const accounts = await receivableAccounts();
    const byId = new Map(accounts.map((a) => [a.customerId, a]));

    const s = byId.get(soon.id);
    assert.ok(s, "bengkel dengan nota jatuh tempo 14 hari harus ada");
    assert.equal(s.dueState, "DUE_SOON");
    assert.equal(s.dueInDays, 14);
    assert.equal(s.outstanding, soonInvoice.total);
    assert.equal(s.oldestInvoiceNumber, soonInvoice.number);

    const o = byId.get(overdue.id);
    assert.ok(o);
    assert.equal(o.dueState, "OVERDUE");
    assert.equal(o.dueInDays, -3);
    assert.equal(o.overdue, overdueInvoice.total);

    const p = byId.get(paid.id);
    assert.ok(p, "bengkel yang sudah lunas tetap ada di daftar");
    assert.equal(p.dueState, "LUNAS");
    assert.equal(p.outstanding, 0);
    assert.deepEqual(p.openInvoices, []);
  });

  test("urutan: jatuh tempo paling dekat dulu, bengkel lunas di bawah", async () => {
    const part = await makePart();
    const today = todayWibDate();
    const later = await makeCustomer();
    await creditSale(later.id, part.id, addDays(today, 40));
    const paid = await makeCustomer();
    const paidInvoice = await creditSale(paid.id, part.id, addDays(today, 1));
    await recordPayment({ idempotencyKey: randomUUID(), invoiceId: paidInvoice.id, amount: paidInvoice.total, method: "TRANSFER", note: null });

    const accounts = await receivableAccounts();
    const iLater = accounts.findIndex((a) => a.customerId === later.id);
    const iPaid = accounts.findIndex((a) => a.customerId === paid.id);
    assert.ok(iLater >= 0 && iPaid >= 0);
    assert.ok(iLater < iPaid, "nota yang jatuh tempo lebih dulu dan belum lunas harus di atas bengkel lunas");
  });
});
