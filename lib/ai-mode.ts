// Mode fitur AI. `demo` (default) hanya membaca data contoh dari database dan tidak pernah
// memanggil layanan AI. `live` memanggil Anthropic bila ANTHROPIC_API_KEY terisi.
// Nilai apa pun selain "live" (termasuk kosong atau salah ketik) jatuh ke "demo" agar aman.
export type AiMode = "demo" | "live";

export const DEMO_LABEL = "Paket Pintar · contoh tampilan";

/** Jeda loading supaya hasil demo terasa natural. Konstan (bukan acak) agar perilaku konsisten. */
export const DEMO_DELAY_MS = 1000;

/** Contoh pertanyaan untuk pencarian demo. Semuanya sudah dicek memberi hasil di data seed. */
export const DEMO_EXAMPLE_QUERIES = [
  "kampas rem depan Avanza 2015",
  "busi Innova",
  "shockbreaker depan Avanza",
  "filter oli Xpander",
] as const;

export function getAiMode(value: string | undefined = process.env.AI_MODE): AiMode {
  return value?.trim().toLowerCase() === "live" ? "live" : "demo";
}

export function waitDemoDelay(ms: number = DEMO_DELAY_MS): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
