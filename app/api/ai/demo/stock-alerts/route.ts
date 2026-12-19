import { handleRoute, jsonOk } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { waitDemoDelay } from "@/lib/ai-mode";
import { stockAlerts } from "@/services/paket-pintar";

// Peringatan selisih stok: data contoh dari database. Tidak memanggil layanan AI, sehingga tidak butuh API key.
export async function GET() {
  return handleRoute(async (requestId) => {
    await requireUser();
    await waitDemoDelay();
    const alerts = await stockAlerts();
    return jsonOk({ source: "demo", alerts }, { requestId });
  });
}
