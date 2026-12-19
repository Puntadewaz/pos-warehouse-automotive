import { handleRoute, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { waitDemoDelay } from "@/lib/ai-mode";
import { dunningDrafts } from "@/services/paket-pintar";

// Draf pesan tagihan: data contoh dari database. Tidak memanggil layanan AI, sehingga tidak butuh API key.
export async function GET() {
  return handleRoute(async (requestId) => {
    await requireUser();
    await waitDemoDelay();
    const drafts = await dunningDrafts();
    return jsonOk({ source: "demo", drafts }, { requestId });
  });
}
