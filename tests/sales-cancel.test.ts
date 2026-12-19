import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api";
import { addDays, todayWibDate } from "@/lib/time";
import { cancelSale, createSale } from "@/services/sales";
import { recordPayment, receivablesByCustomer } from "@/services/receivables";
import { recordStockIn } from "@/services/opname";
import { getDefaultWarehouseId, stockByPart } from "@/services/stock";

async function makeCustomer() {
  return db.customer.create({ data: { name: `Test Batal ${randomUUID().slice(0, 6)}`, type: "WORKSHOP" } });
}

async function makePartWithStock(stock: number) {
  const part = await db.part.create({
    data: {
      name: `Uji Batal ${randomUUID().slice(0, 6)}`,
      category: "MESIN",
      oemNumber: `T-${randomUUID().slice(0, 8)}`,
      partNumberNorm: `T${randomUUID().slice(0, 8)}`.toUpperCase(),
      rack: "TEST-CXL",
      costPrice: 1000,
      priceRetail: 1500,
      priceWorkshop: 1400,
      priceWholesale: 1300,
      minStock: 0,
    },
  });
  await recordStockIn({ idempotencyKey: randomUUID(), partId: part.id, qty: stock, reason: "Uji" });
  return part;
}

async function stockOf(partId: string) {
  const warehouseId = await getDefaultWarehouseId();
  return (await stockByPart(db, warehouseId, [partId])).get(partId) ?? 0;
}

async function expectCode(promise: Promise<unknown>, code: string) {
  await assert.rejects(promise, (err: unknown) => err instanceof AppError && err.code === code, `expected ${code}`);
}

describe("cancel sale", () => {
  test("cash sale: cancelling restores stock and a second cancel is rejected", async () => {
    const customer = await makeCustomer();
    const part = await makePartWithStock(5);
    const sale = await createSale({
      idempotencyKey: randomUUID(),
      customerId: customer.id,
      paymentTerm: "CASH",
      dueDate: null,
      lines: [{ partId: part.id, qty: 2 }],
    });
    assert.equal(await stockOf(part.id), 3);

    const invoice = await db.invoice.findUniqueOrThrow({ where: { number: sale.number } });
    await cancelSale({ invoiceId: invoice.id, actorId: (await db.user.create({ data: { email: `c-${randomUUID()}@test.local`, name: "Pembatal", passwordHash: "x" } })).id });
    assert.equal(await stockOf(part.id), 5);
    await expectCode(cancelSale({ invoiceId: invoice.id, actorId: "00000000-0000-0000-0000-000000000000" }), "INVALID_STATE");
  });

  test("credit sale with a payment cannot be cancelled and stock stays reduced", async () => {
    const customer = await makeCustomer();
    const part = await makePartWithStock(4);
    const sale = await createSale({
      idempotencyKey: randomUUID(),
      customerId: customer.id,
      paymentTerm: "CREDIT",
      dueDate: addDays(todayWibDate(), 14),
      lines: [{ partId: part.id, qty: 1 }],
    });
    const invoice = await db.invoice.findUniqueOrThrow({ where: { number: sale.number } });
    await recordPayment({ idempotencyKey: randomUUID(), invoiceId: invoice.id, amount: 100, method: "CASH", note: null });
    await expectCode(cancelSale({ invoiceId: invoice.id, actorId: "00000000-0000-0000-0000-000000000000" }), "INVALID_STATE");
    assert.equal(await stockOf(part.id), 3);
  });

  test("unpaid credit sale: cancelled invoice no longer counts as receivable", async () => {
    const customer = await makeCustomer();
    const part = await makePartWithStock(3);
    const sale = await createSale({
      idempotencyKey: randomUUID(),
      customerId: customer.id,
      paymentTerm: "CREDIT",
      dueDate: addDays(todayWibDate(), 14),
      lines: [{ partId: part.id, qty: 1 }],
    });
    assert.ok((await receivablesByCustomer()).some((r) => r.customerId === customer.id));
    const invoice = await db.invoice.findUniqueOrThrow({ where: { number: sale.number } });
    const user = await db.user.create({ data: { email: `p-${randomUUID()}@test.local`, name: "Pembatal", passwordHash: "x" } });
    await cancelSale({ invoiceId: invoice.id, actorId: user.id });
    assert.equal((await receivablesByCustomer()).some((r) => r.customerId === customer.id), false);
    assert.equal(await stockOf(part.id), 3);
  });
});
