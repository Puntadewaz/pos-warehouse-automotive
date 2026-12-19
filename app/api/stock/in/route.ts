import { assertJsonMutation, handleRoute, jsonOk, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { stockInSchema } from "@/lib/schemas";
import { recordStockIn } from "@/services/opname";

export async function POST(request: Request) {
  return handleRoute(async (requestId) => {
    await requireUser();
    assertJsonMutation(request);
    const body = stockInSchema.parse(await readJson(request));
    const result = await recordStockIn(body);
    return jsonOk(result, { requestId, status: 201, message: "Barang masuk dicatat" });
  });
}
