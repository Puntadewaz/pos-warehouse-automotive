import { AppError, assertJsonMutation, handleRoute, jsonOk, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { saleSchema } from "@/lib/schemas";
import { parseDateOnly } from "@/lib/time";
import { createSale } from "@/services/sales";

export async function POST(request: Request) {
  return handleRoute(async (requestId) => {
    const user = await requireUser();
    assertJsonMutation(request);
    const body = saleSchema.parse(await readJson(request));
    const dueDate = body.dueDate ? parseDateOnly(body.dueDate) : null;
    if (body.dueDate && !dueDate) {
      throw new AppError(400, "VALIDATION_FAILED", "Tanggal tidak valid", { dueDate: ["Tanggal tidak valid"] });
    }
    const sale = await createSale({
      actorId: user.id,
      idempotencyKey: body.idempotencyKey,
      customerId: body.customerId,
      paymentTerm: body.paymentTerm,
      dueDate,
      lines: body.lines,
    });
    return jsonOk(sale, {
      requestId,
      status: sale.replayed ? 200 : 201,
      message: sale.replayed ? "Nota sudah pernah dibuat" : "Nota berhasil dibuat",
    });
  });
}
