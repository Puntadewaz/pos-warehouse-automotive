import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { recordStockIn, listMovementHistory } from "@/services/opname";
import { searchParts } from "@/services/catalog";

async function makePart(name: string, minStock = 0) {
  return db.part.create({
    data: {
      name: `${name} ${randomUUID().slice(0, 6)}`,
      category: "MESIN",
      oemNumber: `T-${randomUUID().slice(0, 8)}`,
      partNumberNorm: `T${randomUUID().slice(0, 8)}`.toUpperCase(),
      rack: "TEST-ACT",
      costPrice: 1000,
      priceRetail: 1500,
      priceWorkshop: 1400,
      priceWholesale: 1300,
      minStock,
    },
  });
}

describe("stock actor and out-of-stock filter", () => {
  test("stock-in records who did it and the history shows that name", async () => {
    const user = await db.user.create({ data: { email: `actor-${randomUUID()}@test.local`, name: "Uji Pelaku", passwordHash: "x" } });
    const part = await makePart("Uji Pelaku");
    const res = await recordStockIn({ idempotencyKey: randomUUID(), partId: part.id, qty: 4, reason: "Uji", actorId: user.id });
    const movement = await db.stockMovement.findUniqueOrThrow({ where: { id: res.id } });
    assert.equal(movement.createdById, user.id);
    const rows = await listMovementHistory({ q: part.name });
    const row = rows.find((r) => r.partName === part.name);
    assert.equal(row?.actorName, "Uji Pelaku");
  });

  test("movement without an actor stays null instead of guessing a name", async () => {
    const part = await makePart("Uji Tanpa Pelaku");
    await recordStockIn({ idempotencyKey: randomUUID(), partId: part.id, qty: 2, reason: "Uji" });
    const rows = await listMovementHistory({ q: part.name });
    assert.equal(rows.find((r) => r.partName === part.name)?.actorName, null);
  });

  test("outOfStock returns only parts whose stock is zero, with a correct total", async () => {
    // Token unik per run: hanya part dari test ini yang cocok. Part "Uji…" dari file test lain
    // (berjalan paralel di DB yang sama) tidak ikut, sehingga stoknya tidak berubah di tengah query.
    const tag = randomUUID().slice(0, 8);
    const empty = await makePart(`Uji Habis ${tag}`);
    const stocked = await makePart(`Uji Ada Stok ${tag}`);
    await recordStockIn({ idempotencyKey: randomUUID(), partId: stocked.id, qty: 3, reason: "Uji" });
    const result = await searchParts({ q: tag, outOfStock: true, limit: 50 });
    const ids = result.items.map((i) => i.id);
    assert.ok(ids.includes(empty.id), "empty part must be listed");
    assert.ok(!ids.includes(stocked.id), "stocked part must not be listed");
    assert.equal(result.total, result.items.length);
    assert.ok(result.items.every((i) => i.stock === 0));
  });
});
