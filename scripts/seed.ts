/**
 * Mengisi data contoh. Dengan --reset, data demo dikosongkan lebih dulu (ditolak di production
 * kecuali ALLOW_DEMO_RESET=1). Wajib env: DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD.
 * Kata sandi tidak pernah dicetak.
 *   npm run db:seed              -> isi data jika belum ada
 *   npm run db:seed -- --reset   -> kosongkan lalu isi ulang
 */
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { createSale } from "@/services/sales";
import { recordPayment } from "@/services/receivables";
import { createOpname } from "@/services/opname";
import { DEFAULT_WAREHOUSE_CODE, getDefaultWarehouseId, stockByPart } from "@/services/stock";
import { addDays, todayWibDate } from "@/lib/time";
import { CATEGORY_CODES, CUSTOMERS, PARTS, SUPPLIER_BRANDS, VEHICLES, sellingPrices } from "./seed-data";

type CategoryKey = keyof typeof CATEGORY_CODES;

async function reset() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_RESET !== "1") {
    throw new Error("Reset ditolak di production. Set ALLOW_DEMO_RESET=1 bila memang disengaja.");
  }
  await db.$executeRawUnsafe(
    `TRUNCATE "StockMovement", "StockOpname", "Payment", "InvoiceLine", "Invoice", "Customer", "PartFitment", "Part", "VehicleModel", "Warehouse", "Session", "User" RESTART IDENTITY CASCADE`,
  );
  await db.$executeRawUnsafe(`ALTER SEQUENCE invoice_number_seq RESTART WITH 1`);
}

async function seedCatalog(warehouseId: string): Promise<{ id: string; name: string; cost: number }[]> {
  const vehicleIds = new Map<string, string>();
  for (const v of VEHICLES) {
    const row = await db.vehicleModel.create({ data: { brand: v.brand, model: v.model, yearFrom: v.yearFrom, yearTo: v.yearTo } });
    vehicleIds.set(v.code, row.id);
  }
  const allCodes = VEHICLES.map((v) => v.code);

  const created: { id: string; name: string; cost: number }[] = [];
  let seq = 0;
  for (const category of Object.keys(PARTS) as CategoryKey[]) {
    const code = CATEGORY_CODES[category];
    for (const [i, [name, cost, minStock, fits]] of PARTS[category].entries()) {
      seq += 1;
      const oem = `SP-${code}${String(i + 1).padStart(3, "0")}`;
      const aftermarket = `AM-${SUPPLIER_BRANDS[seq % SUPPLIER_BRANDS.length].toUpperCase()}-${1000 + seq}`;
      const rack = `${code}-${String(Math.floor(i / 5) + 1).padStart(2, "0")}-${(i % 5) + 1}`;
      const prices = sellingPrices(cost);
      const codes = fits === "ALL" ? allCodes : fits.split(" ");
      const part = await db.part.create({
        data: {
          name,
          category,
          oemNumber: oem,
          aftermarketNumber: aftermarket,
          partNumberNorm: oem.toUpperCase().replace(/[^A-Z0-9]/g, ""),
          rack,
          costPrice: cost,
          priceRetail: prices.retail,
          priceWorkshop: prices.workshop,
          priceWholesale: prices.wholesale,
          minStock,
          fitments: {
            create: codes.map((c) => {
              const v = VEHICLES.find((x) => x.code === c)!;
              return { vehicleModelId: vehicleIds.get(c)!, yearFrom: v.yearFrom, yearTo: v.yearTo };
            }),
          },
        },
      });
      created.push({ id: part.id, name, cost });
    }
  }

  // Stok awal sebagai movement IN. Sebagian sengaja rendah untuk demo "stok hampir habis".
  await db.stockMovement.createMany({
    data: created.map((p, i) => ({
      warehouseId,
      partId: p.id,
      type: "IN" as const,
      qty: i % 9 === 0 ? 2 : 10 + ((i * 7) % 30),
      unitCost: p.cost,
      reason: "Stok awal (data contoh)",
    })),
  });
  return created;
}

async function main() {
  for (const key of ["DATABASE_URL", "ADMIN_EMAIL", "ADMIN_PASSWORD"]) {
    if (!process.env[key]) throw new Error(`Env ${key} belum diset`);
  }
  if (process.argv.includes("--reset")) await reset();

  if ((await db.warehouse.count()) > 0) {
    console.log("Data sudah ada. Jalankan dengan --reset untuk mengisi ulang.");
    return;
  }

  await db.user.create({
    data: {
      email: process.env.ADMIN_EMAIL!,
      name: "Admin Demo",
      passwordHash: await hashPassword(process.env.ADMIN_PASSWORD!),
    },
  });
  const warehouse = await db.warehouse.create({ data: { code: DEFAULT_WAREHOUSE_CODE, name: "Gudang Utama" } });
  const parts = await seedCatalog(warehouse.id);

  const customers = [];
  for (const c of CUSTOMERS) {
    customers.push(await db.customer.create({ data: { name: c.name, type: c.type, phone: c.phone } }));
  }

  // Transaksi contoh lewat layanan yang sama dengan aplikasi, sehingga aturan stok dan piutang tetap berlaku.
  const sale = await createSale({
    idempotencyKey: randomUUID(),
    customerId: customers[1].id,
    paymentTerm: "CREDIT",
    dueDate: addDays(todayWibDate(), 14),
    lines: [
      { partId: parts[0].id, qty: 2 },
      { partId: parts[30].id, qty: 1 },
    ],
  });
  await recordPayment({
    idempotencyKey: randomUUID(),
    invoiceId: sale.id,
    amount: 100_000,
    method: "TRANSFER",
    note: "Bayar sebagian (data contoh)",
  });
  await createSale({
    idempotencyKey: randomUUID(),
    customerId: customers[0].id,
    paymentTerm: "CASH",
    dueDate: null,
    lines: [{ partId: parts[1].id, qty: 4 }],
  });

  // Opname contoh: satu selisih beralasan (stok sistem dikurangi 1). Dipilih part yang masih
  // punya stok setelah transaksi contoh; part yang sudah habis terjual tidak boleh dikurangi lagi.
  const warehouseId = await getDefaultWarehouseId();
  const opnamePart = parts[2];
  const stock = await stockByPart(db, warehouseId, [opnamePart.id]);
  await createOpname({
    idempotencyKey: randomUUID(),
    note: "Opname contoh",
    lines: [{ partId: opnamePart.id, countedQty: Math.max(0, (stock.get(opnamePart.id) ?? 0) - 1), reason: "Rusak saat dipindah rak" }],
  });

  const allStock = await stockByPart(db, warehouseId, parts.map((p) => p.id));
  const negativeCount = [...allStock.values()].filter((qty) => qty < 0).length;
  if (negativeCount > 0) throw new Error(`Stok negatif setelah seed: ${negativeCount} part`);

  console.log(`Seed selesai: ${parts.length} part, ${VEHICLES.length} model mobil, ${customers.length} pelanggan.`);
}

main()
  .catch((error) => {
    console.error("Seed gagal:", (error as Error).message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
