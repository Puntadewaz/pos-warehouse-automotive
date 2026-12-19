import { assertJsonMutation, handleRoute, jsonOk, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { paymentSchema } from "@/lib/schemas";
import { recordPayment } from "@/services/receivables";

export async function POST(request: Request) {
  return handleRoute(async (requestId) => {
    await requireUser();
    assertJsonMutation(request);
    const body = paymentSchema.parse(await readJson(request));
    const payment = await recordPayment({ ...body, note: body.note ?? null });
    return jsonOk(payment, {
      requestId,
      status: payment.replayed ? 200 : 201,
      message: payment.replayed ? "Pembayaran sudah pernah dicatat" : "Pembayaran dicatat",
    });
  });
}
