import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

/** Draf milik satu pengguna. Draf tidak mengubah stok, piutang, atau harga. */
export async function getDraft(userId: string, kind: string) {
  return db.draft.findUnique({ where: { userId_kind: { userId, kind } }, select: { payload: true, updatedAt: true } });
}

/** Payload sudah divalidasi zod di route (lib/draft-schemas.ts) sebelum sampai sini. */
export async function saveDraft(userId: string, kind: string, payload: object) {
  const json = payload as Prisma.InputJsonObject;
  return db.draft.upsert({
    where: { userId_kind: { userId, kind } },
    create: { userId, kind, payload: json },
    update: { payload: json },
    select: { updatedAt: true },
  });
}
