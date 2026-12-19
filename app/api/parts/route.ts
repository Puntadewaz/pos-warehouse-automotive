import { handleRoute, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { partsQuerySchema } from "@/lib/schemas";
import { searchParts } from "@/services/catalog";

export async function GET(request: Request) {
  return handleRoute(async (requestId) => {
    await requireUser();
    const url = new URL(request.url);
    const query = partsQuerySchema.parse(Object.fromEntries(url.searchParams));
    const result = await searchParts(query);
    return jsonOk(result.items, {
      requestId,
      meta: { total: result.total, limit: query.limit ?? 20, offset: query.offset ?? 0 },
    });
  });
}
