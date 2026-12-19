import { assertJsonMutation, handleRoute, jsonOk, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { aiSearchSchema } from "@/lib/schemas";
import { aiSearch } from "@/services/ai-search";

export async function POST(request: Request) {
  return handleRoute(async (requestId) => {
    await requireUser();
    assertJsonMutation(request);
    const body = aiSearchSchema.parse(await readJson(request));
    const result = await aiSearch(body.query);
    return jsonOk(result, { requestId, meta: { source: "ai", model: "claude-haiku-5-5" } });
  });
}
