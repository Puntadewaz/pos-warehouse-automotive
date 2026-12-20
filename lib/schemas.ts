import { z } from "zod";

// Validasi input di server. Frontend hanya untuk UX; ini yang otoritatif.
const idempotencyKey = z.string().min(8).max(100);
const cuid = z.string().min(1).max(64);
const money = z.number().int().min(1).max(1_000_000_000);
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal YYYY-MM-DD");

export const loginSchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(1).max(200),
});

export const partsQuerySchema = z.object({
  q: z.string().max(100).optional(),
  brand: z.string().max(60).optional(),
  model: z.string().max(60).optional(),
  year: z.coerce.number().int().min(1980).max(2100).optional(),
  category: z.enum(["MESIN", "REM", "KAKI_KAKI", "KELISTRIKAN", "BODY", "FILTER_OLI"]).optional(),
  habis: z.enum(["1"]).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional(),
  offset: z.coerce.number().int().min(0).max(100_000).optional(),
});

export const saleSchema = z
  .object({
    idempotencyKey,
    customerId: cuid,
    paymentTerm: z.enum(["CASH", "CREDIT"]),
    dueDate: dateOnly.nullable().optional(),
    lines: z
      .array(z.object({ partId: cuid, qty: z.number().int().min(1).max(9999) }))
      .min(1)
      .max(50),
  })
  .refine((v) => new Set(v.lines.map((l) => l.partId)).size === v.lines.length, {
    message: "Barang tidak boleh ganda dalam satu nota",
    path: ["lines"],
  });

export const paymentSchema = z.object({
  idempotencyKey,
  invoiceId: cuid,
  amount: money,
  method: z.enum(["CASH", "TRANSFER", "QRIS"]),
  /** Tanggal bayar WIB. Kosong berarti sekarang. Aturan tanggal dicek di service. */
  paidOn: dateOnly.nullable().optional(),
  note: z.string().max(200).nullable().optional(),
});

export const opnameSchema = z
  .object({
    idempotencyKey,
    note: z.string().max(200).nullable().optional(),
    lines: z
      .array(
        z.object({
          partId: cuid,
          countedQty: z.number().int().min(0).max(1_000_000),
          reason: z.string().max(200).nullable().optional(),
        }),
      )
      .min(1)
      .max(300),
  })
  .refine((v) => new Set(v.lines.map((l) => l.partId)).size === v.lines.length, {
    message: "Part tidak boleh ganda dalam satu opname",
    path: ["lines"],
  });

export const stockInSchema = z.object({
  idempotencyKey,
  partId: cuid,
  qty: z.number().int().min(1).max(1_000_000),
  reason: z.string().trim().min(3).max(200),
});

export const aiSearchSchema = z.object({
  query: z.string().trim().min(2).max(300),
});
