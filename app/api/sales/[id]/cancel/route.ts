import { assertJsonMutation, handleRoute, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { cancelSale } from "@/services/sales";

type Context = { params: Promise<{ id: string }> };

// Pembatalan nota: hanya pengguna yang sudah login. Aturan dan efek stok ada di services/sales.ts.
export async function POST(request: Request, context: Context) {
  return handleRoute(async (requestId) => {
    const user = await requireUser();
    assertJsonMutation(request);
    const { id } = await context.params;
    const result = await cancelSale({ invoiceId: id, actorId: user.id });
    return jsonOk(result, { requestId, message: `Nota ${result.number} dibatalkan. Stok dikembalikan.` });
  });
}
