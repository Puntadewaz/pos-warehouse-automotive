import { handleRoute, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { waitDemoDelay } from "@/lib/ai-mode";
import { reorderSuggestions } from "@/services/paket-pintar";

// Saran pesan ulang: data contoh dari database. Tidak memanggil layanan AI, sehingga tidak butuh API key.
export async function GET() {
  return handleRoute(async (requestId) => {
    await requireUser();
    await waitDemoDelay();
    const suggestions = await reorderSuggestions();
    return jsonOk({ source: "demo", suggestions }, { requestId });
  });
}
