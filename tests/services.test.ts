import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/api";
import { hashPassword, login, verifyPassword } from "@/lib/auth";
import { roundUpToStep, formatRupiah } from "@/lib/money";
import { startOfTodayWib, parseDateOnly, todayWibDate, addDays } from "@/lib/time";
import { createSale } from "@/services/sales";
import { recordPayment, receivablesByCustomer } from "@/services/receivables";
import { createOpname, recordStockIn } from "@/services/opname";
import { getDefaultWarehouseId, stockByPart } from "@/services/stock";
import { searchParts } from "@/services/catalog";
import { sellingPrices } from "../scripts/seed-data";

async function expectCode(promise: Promise<unknown>, code: string) {
  await assert.rejects(promise, (err: unknown) => err instanceof AppError && err.code === code, `expected ${code}`);
}

async function makeCustomer(type: "RETAIL" | "WORKSHOP" | "WHOLESALE") {
  return db.customer.create({ data: { name: `Test ${type} ${randomUUID().slice(0, 6)}`, type } });
}

/** Part uji terisolasi dengan stok awal tertentu, agar test tidak saling mengganggu. */
async function makePart(stock: number, cost = 100_000) {
  const prices = sellingPrices(cost);
  const part = await db.part.create({
    data: {
      name: `Uji ${randomUUID().slice(0, 8)}`,
      category: "MESIN",
      oemNumber: `T-${randomUUID().slice(0, 8)}`,
      partNumberNorm: `T${randomUUID().slice(0, 8)}`.toUpperCase(),
      rack: "TEST-1",
      costPrice: cost,
      priceRetail: prices.retail,
      priceWorkshop: prices.workshop,
      priceWholesale: prices.wholesale,
      minStock: 0,
    },
  });
  if (stock > 0) await recordStockIn({ idempotencyKey: randomUUID(), partId: part.id, qty: stock, reason: "Stok uji" });
  return part;
}

async function stockOf(partId: string) {
  const warehouseId = await getDefaultWarehouseId();
  return (await stockByPart(db, warehouseId, [partId])).get(partId) ?? 0;
}

describe("money & time helpers", () => {
  test("rupiah stays integer and rounds to Rp500 steps", () => {
    assert.equal(roundUpToStep(120_001), 120_500);
    assert.equal(roundUpToStep(120_000), 120_000);
    assert.ok(formatRupiah(1500).includes("1.500"));
  });

  test("selling price order is retail > workshop > wholesale and all integers", () => {
    const p = sellingPrices(123_456);
    assert.ok(p.retail > p.workshop && p.workshop > p.wholesale);
    for (const v of Object.values(p)) assert.equal(Number.isInteger(v), true);
  });

  test("date-only parsing rejects impossible dates", () => {
    assert.ok(parseDateOnly("2026-02-28"));
    assert.equal(parseDateOnly("2026-02-31"), null);
    assert.equal(parseDateOnly("28-02-2026"), null);
  });

  test("WIB day boundary is 17:00 UTC of previous day", () => {
    const start = startOfTodayWib(new Date("2026-12-19T10:00:00Z"));
    assert.equal(start.toISOString(), "2026-12-18T17:00:00.000Z");
    assert.equal(todayWibDate(new Date("2026-12-18T18:00:00Z")).toISOString(), "2026-12-19T00:00:00.000Z");
  });
});

describe("catalog seed", () => {
  test("seed provides 150-200 sample parts across 6 categories and 6 vehicle models", async () => {
    // Hanya part dari seed (SP-*). Part uji dari makePart (T-*) ikut tersimpan antar-run dan tidak dihitung.
    const seeded = { NOT: { oemNumber: { startsWith: "T-" } } };
    const count = await db.part.count({ where: seeded });
    assert.ok(count >= 150 && count <= 200, `part count ${count}`);
    const categories = await db.part.groupBy({ by: ["category"], where: seeded });
    assert.equal(categories.length, 6);
    assert.equal(await db.vehicleModel.count(), 6);
  });

  test("search by vehicle and year finds brake pads for Avanza 2015", async () => {
    const { items } = await searchParts({ q: "kampas rem depan", brand: "Toyota", model: "Avanza", year: 2015 });
    assert.ok(items.some((i) => i.name === "Kampas rem depan"));
    assert.ok(items.every((i) => i.fitments.some((f) => f.model === "Avanza")));
  });

  test("search by part number ignores dashes and case", async () => {
    const { items } = await searchParts({ q: "sp-r001" });
    assert.ok(items.some((i) => i.oemNumber === "SP-R001"));
  });
});

describe("sales & stock ledger", () => {
  test("sale reduces stock through a SALE movement and uses the price of the buyer type", async () => {
    const part = await makePart(5);
    const workshop = await makeCustomer("WORKSHOP");
    const sale = await createSale({
      idempotencyKey: randomUUID(),
      customerId: workshop.id,
      paymentTerm: "CASH",
      dueDate: null,
      lines: [{ partId: part.id, qty: 2 }],
    });
    assert.equal(await stockOf(part.id), 3);
    assert.equal(sale.total, part.priceWorkshop * 2);
    const movements = await db.stockMovement.findMany({ where: { partId: part.id, type: "SALE" } });
    assert.equal(movements.length, 1);
    assert.equal(movements[0].qty, -2);
  });

  test("retail buyer pays retail price, wholesale buyer pays wholesale price", async () => {
    const part = await makePart(10);
    const retail = await createSale({ idempotencyKey: randomUUID(), customerId: (await makeCustomer("RETAIL")).id, paymentTerm: "CASH", dueDate: null, lines: [{ partId: part.id, qty: 1 }] });
    const wholesale = await createSale({ idempotencyKey: randomUUID(), customerId: (await makeCustomer("WHOLESALE")).id, paymentTerm: "CASH", dueDate: null, lines: [{ partId: part.id, qty: 1 }] });
    assert.equal(retail.total, part.priceRetail);
    assert.equal(wholesale.total, part.priceWholesale);
  });

  test("insufficient stock is rejected and leaves no partial movement", async () => {
    const part = await makePart(1);
    await expectCode(
      createSale({ idempotencyKey: randomUUID(), customerId: (await makeCustomer("RETAIL")).id, paymentTerm: "CASH", dueDate: null, lines: [{ partId: part.id, qty: 2 }] }),
      "INSUFFICIENT_STOCK",
    );
    assert.equal(await stockOf(part.id), 1);
  });

  test("two concurrent sales for the last unit: exactly one succeeds (no overselling)", async () => {
    const part = await makePart(1);
    const customer = await makeCustomer("RETAIL");
    const attempts = await Promise.allSettled(
      [0, 1].map(() =>
        createSale({ idempotencyKey: randomUUID(), customerId: customer.id, paymentTerm: "CASH", dueDate: null, lines: [{ partId: part.id, qty: 1 }] }),
      ),
    );
    const ok = attempts.filter((a) => a.status === "fulfilled").length;
    assert.equal(ok, 1);
    assert.equal(await stockOf(part.id), 0);
  });

  test("same idempotency key never creates a second invoice or second stock movement", async () => {
    const part = await makePart(5);
    const customer = await makeCustomer("RETAIL");
    const key = randomUUID();
    const first = await createSale({ idempotencyKey: key, customerId: customer.id, paymentTerm: "CASH", dueDate: null, lines: [{ partId: part.id, qty: 1 }] });
    const second = await createSale({ idempotencyKey: key, customerId: customer.id, paymentTerm: "CASH", dueDate: null, lines: [{ partId: part.id, qty: 1 }] });
    assert.equal(second.id, first.id);
    assert.equal(second.replayed, true);
    assert.equal(await stockOf(part.id), 4);
  });

  test("credit sale requires a due date; cash sale is recorded as fully paid", async () => {
    const part = await makePart(3);
    const customer = await makeCustomer("WORKSHOP");
    await expectCode(
      createSale({ idempotencyKey: randomUUID(), customerId: customer.id, paymentTerm: "CREDIT", dueDate: null, lines: [{ partId: part.id, qty: 1 }] }),
      "VALIDATION_FAILED",
    );
    const cash = await createSale({ idempotencyKey: randomUUID(), customerId: customer.id, paymentTerm: "CASH", dueDate: null, lines: [{ partId: part.id, qty: 1 }] });
    const paid = await db.payment.aggregate({ where: { invoiceId: cash.id }, _sum: { amount: true } });
    assert.equal(paid._sum.amount, cash.total);
  });

  test("invoice numbers come from a sequence and are unique", async () => {
    const part = await makePart(3);
    const customer = await makeCustomer("RETAIL");
    const a = await createSale({ idempotencyKey: randomUUID(), customerId: customer.id, paymentTerm: "CASH", dueDate: null, lines: [{ partId: part.id, qty: 1 }] });
    const b = await createSale({ idempotencyKey: randomUUID(), customerId: customer.id, paymentTerm: "CASH", dueDate: null, lines: [{ partId: part.id, qty: 1 }] });
    assert.notEqual(a.number, b.number);
    assert.match(a.number, /^INV-\d{8}-\d{6}$/);
  });
});

describe("receivables", () => {
  test("partial payment reduces the balance; overpayment is rejected", async () => {
    const part = await makePart(5);
    const customer = await makeCustomer("WORKSHOP");
    const sale = await createSale({
      idempotencyKey: randomUUID(),
      customerId: customer.id,
      paymentTerm: "CREDIT",
      dueDate: addDays(todayWibDate(), 7),
      lines: [{ partId: part.id, qty: 1 }],
    });
    const total = sale.total;
    await recordPayment({ idempotencyKey: randomUUID(), invoiceId: sale.id, amount: 1000, method: "TRANSFER", note: null });
    const rows = await receivablesByCustomer();
    const row = rows.find((r) => r.customerId === customer.id);
    assert.equal(row?.outstanding, total - 1000);
    await expectCode(
      recordPayment({ idempotencyKey: randomUUID(), invoiceId: sale.id, amount: total, method: "CASH", note: null }),
      "OVERPAYMENT",
    );
  });

  test("concurrent payments cannot pay more than the outstanding balance", async () => {
    const part = await makePart(5);
    const customer = await makeCustomer("WHOLESALE");
    const sale = await createSale({ idempotencyKey: randomUUID(), customerId: customer.id, paymentTerm: "CREDIT", dueDate: addDays(todayWibDate(), 7), lines: [{ partId: part.id, qty: 1 }] });
    const results = await Promise.allSettled(
      [0, 1, 2].map(() => recordPayment({ idempotencyKey: randomUUID(), invoiceId: sale.id, amount: sale.total, method: "CASH", note: null })),
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    const sum = await db.payment.aggregate({ where: { invoiceId: sale.id }, _sum: { amount: true } });
    assert.equal(sum._sum.amount, sale.total);
  });

  test("cash invoices have no receivable and cannot take payments", async () => {
    const part = await makePart(2);
    const sale = await createSale({ idempotencyKey: randomUUID(), customerId: (await makeCustomer("RETAIL")).id, paymentTerm: "CASH", dueDate: null, lines: [{ partId: part.id, qty: 1 }] });
    await expectCode(recordPayment({ idempotencyKey: randomUUID(), invoiceId: sale.id, amount: 1, method: "CASH", note: null }), "INVALID_STATE");
  });
});

describe("stock opname", () => {
  test("a difference without a reason is rejected", async () => {
    const part = await makePart(4);
    await expectCode(
      createOpname({ idempotencyKey: randomUUID(), note: null, lines: [{ partId: part.id, countedQty: 3, reason: null }] }),
      "ADJUSTMENT_REASON_REQUIRED",
    );
    assert.equal(await stockOf(part.id), 4);
  });

  test("difference is recorded as ADJUSTMENT with reason and valued in rupiah", async () => {
    const part = await makePart(5, 200_000);
    const result = await createOpname({
      idempotencyKey: randomUUID(),
      note: "uji",
      lines: [{ partId: part.id, countedQty: 3, reason: "Rusak saat pindah rak" }],
    });
    const line = result.lines[0];
    assert.equal(line.systemQty, 5);
    assert.equal(line.diffQty, -2);
    assert.equal(line.diffValue, -400_000);
    assert.equal(await stockOf(part.id), 3);
    const adj = await db.stockMovement.findFirst({ where: { partId: part.id, type: "ADJUSTMENT" } });
    assert.equal(adj?.reason, "Rusak saat pindah rak");
  });

  test("no difference creates no movement", async () => {
    const part = await makePart(2);
    await createOpname({ idempotencyKey: randomUUID(), note: null, lines: [{ partId: part.id, countedQty: 2, reason: null }] });
    assert.equal(await db.stockMovement.count({ where: { partId: part.id, type: "ADJUSTMENT" } }), 0);
  });
});

describe("stock in idempotency", () => {
  test("retry with the same key records the stock once and returns the same movement", async () => {
    const part = await makePart(0);
    const key = randomUUID();
    const first = await recordStockIn({ idempotencyKey: key, partId: part.id, qty: 5, reason: "Terima dari supplier" });
    const second = await recordStockIn({ idempotencyKey: key, partId: part.id, qty: 5, reason: "Terima dari supplier" });
    assert.equal(first.replayed, false);
    assert.equal(second.replayed, true);
    assert.equal(second.id, first.id);
    assert.equal(await stockOf(part.id), 5);
  });

  test("concurrent double submit with the same key: exactly one movement, no error", async () => {
    const part = await makePart(0);
    const key = randomUUID();
    const input = { idempotencyKey: key, partId: part.id, qty: 7, reason: "Klik dua kali" };
    const results = await Promise.all([recordStockIn(input), recordStockIn(input)]);
    assert.equal(results[0].id, results[1].id);
    assert.equal(results.filter((r) => !r.replayed).length, 1);
    assert.equal(await db.stockMovement.count({ where: { idempotencyKey: key } }), 1);
    assert.equal(await stockOf(part.id), 7);
  });

  test("different keys record separate stock-in movements", async () => {
    const part = await makePart(0);
    await recordStockIn({ idempotencyKey: randomUUID(), partId: part.id, qty: 2, reason: "Terima A" });
    await recordStockIn({ idempotencyKey: randomUUID(), partId: part.id, qty: 3, reason: "Terima B" });
    assert.equal(await stockOf(part.id), 5);
  });
});

describe("database integrity constraints", () => {
  test("ADJUSTMENT without reason is rejected by the database itself", async () => {
    const part = await makePart(1);
    const warehouseId = await getDefaultWarehouseId();
    await assert.rejects(
      db.stockMovement.create({ data: { warehouseId, partId: part.id, type: "ADJUSTMENT", qty: 1, unitCost: 1, reason: "   " } }),
    );
  });

  test("a SALE movement with positive qty is rejected by the database", async () => {
    const part = await makePart(1);
    const warehouseId = await getDefaultWarehouseId();
    await assert.rejects(db.stockMovement.create({ data: { warehouseId, partId: part.id, type: "SALE", qty: 1, unitCost: 1 } }));
  });

  test("credit invoice without due date is rejected by the database", async () => {
    const customer = await makeCustomer("WORKSHOP");
    const warehouseId = await getDefaultWarehouseId();
    await assert.rejects(
      db.invoice.create({ data: { number: `T-${randomUUID()}`, warehouseId, customerId: customer.id, customerType: "WORKSHOP", paymentTerm: "CREDIT", total: 0 } }),
    );
  });
});

describe("authentication", () => {
  let email: string;
  before(async () => {
    email = `uji-${randomUUID().slice(0, 8)}@demo.local`;
    await db.user.create({ data: { email, name: "Uji", passwordHash: await hashPassword("Rahasia!123") } });
  });

  test("password hash verifies and is not stored in plain text", async () => {
    const stored = (await db.user.findUniqueOrThrow({ where: { email } })).passwordHash;
    assert.notEqual(stored, "Rahasia!123");
    assert.equal(await verifyPassword("Rahasia!123", stored), true);
    assert.equal(await verifyPassword("salah", stored), false);
  });

  test("session stores only the SHA-256 of the token, never the raw token", async () => {
    const { token } = await login(email, "Rahasia!123");
    const rows = await db.session.findMany({ where: { user: { email } } });
    assert.ok(rows.length >= 1);
    assert.ok(rows.every((r) => r.id !== token && r.id.length === 64));
  });

  test("account locks after repeated wrong passwords and rejects even the right one", async () => {
    const lockEmail = `lock-${randomUUID().slice(0, 8)}@demo.local`;
    await db.user.create({ data: { email: lockEmail, name: "Kunci", passwordHash: await hashPassword("Benar!123") } });
    for (let i = 0; i < 5; i++) {
      await expectCode(login(lockEmail, "salah"), "LOGIN_FAILED");
    }
    await expectCode(login(lockEmail, "Benar!123"), "ACCOUNT_LOCKED");
  });
});
