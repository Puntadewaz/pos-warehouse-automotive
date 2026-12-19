import { z } from "zod";

export const DRAFT_KINDS = ["SALE", "OPNAME"] as const;
export type DraftKind = (typeof DRAFT_KINDS)[number];

export function isDraftKind(value: string): value is DraftKind {
  return (DRAFT_KINDS as readonly string[]).includes(value);
}

/**
 * Snapshot part disimpan utuh agar draf bisa dipulihkan. Harga di snapshot hanya untuk tampilan:
 * saat nota disimpan, server menghitung ulang harga dan stok.
 */
const partSnapshot = z
  .record(z.string().max(64), z.unknown())
  .refine((part) => typeof part.id === "string" && part.id.length > 0 && part.id.length <= 64, "Part tidak valid");

export const saleDraftSchema = z.object({
  customerId: z.string().max(64).nullable(),
  paymentTerm: z.enum(["CASH", "CREDIT"]),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  lines: z.array(z.object({ part: partSnapshot, qty: z.number().int().min(1).max(9999) })).max(100),
});

export const opnameDraftSchema = z.object({
  note: z.string().max(200),
  counts: z.record(z.string().max(64), z.string().max(12)),
  reasons: z.record(z.string().max(64), z.string().max(200)),
});

export const draftSchemas = { SALE: saleDraftSchema, OPNAME: opnameDraftSchema } as const;
