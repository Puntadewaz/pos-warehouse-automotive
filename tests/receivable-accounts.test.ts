import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api";
import { addDays, todayWibDate, wibDateOnly } from "@/lib/time";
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

describe("recordPayment: metode QRIS dan tanggal bayar", () => {
  function expectValidation(promise: Promise<unknown>) {
    return assert.rejects(promise, (err: unknown) => err instanceof AppError && err.code === "VALIDATION_FAILED");
  }

  test("QRIS tersimpan; tanggal bayar hari ini memakai waktu sekarang", async () => {
    const part = await makePart();
    const customer = await makeCustomer();
    const invoice = await creditSale(customer.id, part.id, addDays(todayWibDate(), 30));
    const res = await recordPayment({
      idempotencyKey: randomUUID(),
      invoiceId: invoice.id,
      amount: 100,
      method: "QRIS",
      paidOn: wibDateOnly(),
      note: null,
    });
    const payment = await db.payment.findUniqueOrThrow({ where: { id: res.id } });
    assert.equal(payment.method, "QRIS");
    assert.ok(Math.abs(payment.paidAt.getTime() - Date.now()) < 60_000, "tanggal hari ini harus memakai waktu sekarang");
  });

  test("tanggal bayar di masa depan ditolak", async () => {
    const part = await makePart();
    const customer = await makeCustomer();
    const invoice = await creditSale(customer.id, part.id, addDays(todayWibDate(), 30));
    await expectValidation(
      recordPayment({ idempotencyKey: randomUUID(), invoiceId: invoice.id, amount: 100, method: "CASH", paidOn: wibDateOnly(new Date(Date.now() + 2 * 86_400_000)), note: null }),
    );
  });

  test("tanggal bayar sebelum tanggal nota ditolak; tanggal valid disimpan sebagai 00:00 WIB", async () => {
    const part = await makePart();
    const customer = await makeCustomer();
    const invoice = await creditSale(customer.id, part.id, addDays(todayWibDate(), 30));
    await expectValidation(
      recordPayment({ idempotencyKey: randomUUID(), invoiceId: invoice.id, amount: 100, method: "CASH", paidOn: wibDateOnly(new Date(Date.now() - 86_400_000)), note: null }),
    );

    // Setup test saja: nota dibuat 3 hari lalu agar tanggal bayar 2 hari lalu valid.
    await db.invoice.update({ where: { id: invoice.id }, data: { createdAt: new Date(Date.now() - 3 * 86_400_000) } });
    const paidOn = wibDateOnly(new Date(Date.now() - 2 * 86_400_000));
    const res = await recordPayment({ idempotencyKey: randomUUID(), invoiceId: invoice.id, amount: 100, method: "TRANSFER", paidOn, note: null });
    const payment = await db.payment.findUniqueOrThrow({ where: { id: res.id } });
    assert.equal(payment.paidAt.toISOString(), new Date(`${paidOn}T00:00:00+07:00`).toISOString());
  });
});
