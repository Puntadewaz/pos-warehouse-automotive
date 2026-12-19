import { assertJsonMutation, handleRoute, jsonOk, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { getAiMode, waitDemoDelay } from "@/lib/ai-mode";
import { aiSearchSchema } from "@/lib/schemas";
import { AI_SEARCH_MODEL, aiSearch } from "@/services/ai-search";
import { demoSearch } from "@/services/ai-demo-search";

export async function POST(request: Request) {
  return handleRoute(async (requestId) => {
    await requireUser();
    assertJsonMutation(request);
    const body = aiSearchSchema.parse(await readJson(request));

    // Mode demo tidak pernah memanggil layanan AI, jadi tidak butuh API key.
    if (getAiMode() === "demo") {
      await waitDemoDelay();
      return jsonOk(await demoSearch(body.query), { requestId, meta: { mode: "demo" } });
    }

    const result = await aiSearch(body.query);
    return jsonOk(result, { requestId, meta: { mode: "live", model: AI_SEARCH_MODEL } });
  });
}
