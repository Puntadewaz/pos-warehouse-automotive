import { Prisma, type PartCategory } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getDefaultWarehouseId, normalizePartNumber, stockByPart } from "@/services/stock";

export type PartSearchInput = {
  q?: string;
  brand?: string;
  model?: string;
  year?: number;
  category?: PartCategory;
  limit?: number;
  offset?: number;
};

export type PartSearchResult = {
  id: string;
  name: string;
  category: PartCategory;
  oemNumber: string;
  aftermarketNumber: string | null;
  rack: string;
  stock: number;
  minStock: number;
  prices: { retail: number; workshop: number; wholesale: number };
  fitments: { brand: string; model: string; yearFrom: number; yearTo: number }[];
};

const MAX_LIMIT = 50;

/**
 * Cari part lewat teks, nomor part (asli/aftermarket), atau mobil (merk/model/tahun).
 * Semua filter digabung dengan AND.
 */
export async function searchParts(input: PartSearchInput): Promise<{ items: PartSearchResult[]; total: number }> {
  const limit = Math.min(input.limit ?? 20, MAX_LIMIT);
  const offset = input.offset ?? 0;
  const where: Prisma.PartWhereInput = {};
  const and: Prisma.PartWhereInput[] = [];

  const q = input.q?.trim();
  if (q) {
    const normalized = normalizePartNumber(q);
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { oemNumber: { contains: q, mode: "insensitive" } },
        { aftermarketNumber: { contains: q, mode: "insensitive" } },
        ...(normalized ? [{ partNumberNorm: { contains: normalized } }] : []),
      ],
    });
  }

  if (input.category) and.push({ category: input.category });

  if (input.brand || input.model || input.year) {
    and.push({
      fitments: {
        some: {
          ...(input.brand || input.model
            ? {
                vehicleModel: {
                  ...(input.brand ? { brand: { equals: input.brand, mode: "insensitive" } } : {}),
                  ...(input.model ? { model: { contains: input.model, mode: "insensitive" } } : {}),
                },
              }
            : {}),
          ...(input.year ? { yearFrom: { lte: input.year }, yearTo: { gte: input.year } } : {}),
        },
      },
    });
  }

  if (and.length > 0) where.AND = and;

  const [total, parts, warehouseId] = await Promise.all([
    db.part.count({ where }),
    db.part.findMany({
      where,
      // id sebagai pengurut kedua: nama yang sama tidak boleh berpindah halaman saat paginasi.
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: offset,
      take: limit,
      include: { fitments: { include: { vehicleModel: true } } },
    }),
    getDefaultWarehouseId(),
  ]);

  const stock = await stockByPart(
    db,
    warehouseId,
    parts.map((p) => p.id),
  );

  return {
    total,
    items: parts.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      oemNumber: p.oemNumber,
      aftermarketNumber: p.aftermarketNumber,
      rack: p.rack,
      stock: stock.get(p.id) ?? 0,
      minStock: p.minStock,
      prices: { retail: p.priceRetail, workshop: p.priceWorkshop, wholesale: p.priceWholesale },
      fitments: p.fitments.map((f) => ({
        brand: f.vehicleModel.brand,
        model: f.vehicleModel.model,
        yearFrom: f.yearFrom,
        yearTo: f.yearTo,
      })),
    })),
  };
}

export async function listVehicleModels() {
  return db.vehicleModel.findMany({ orderBy: [{ brand: "asc" }, { model: "asc" }] });
}
