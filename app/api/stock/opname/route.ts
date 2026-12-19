import { assertJsonMutation, handleRoute, jsonOk, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { opnameSchema } from "@/lib/schemas";
import { createOpname } from "@/services/opname";

export async function POST(request: Request) {
  return handleRoute(async (requestId) => {
    const user = await requireUser();
    assertJsonMutation(request);
    const body = opnameSchema.parse(await readJson(request));
    const result = await createOpname({
      actorId: user.id,
      idempotencyKey: body.idempotencyKey,
      note: body.note ?? null,
      lines: body.lines.map((l) => ({ partId: l.partId, countedQty: l.countedQty, reason: l.reason ?? null })),
    });
    return jsonOk(result, {
      requestId,
      status: result.replayed ? 200 : 201,
      message: result.replayed ? "Stok opname sudah pernah disimpan" : "Stok opname disimpan",
    });
  });
}
