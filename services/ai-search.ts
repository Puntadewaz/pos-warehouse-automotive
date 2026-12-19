import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { AppError } from "@/lib/api";
import { db } from "@/lib/db";
import { searchParts, type PartSearchResult } from "@/services/catalog";
import { CATEGORY_LABEL } from "@/lib/labels";

// Model sesuai keputusan proposal (model murah). Jangan ganti tanpa keputusan baru.
export const AI_SEARCH_MODEL = "claude-haiku-5-5";
const CATEGORIES = ["MESIN", "REM", "KAKI_KAKI", "KELISTRIKAN", "BODY", "FILTER_OLI"] as const;

const parsedSchema = z.object({
  brand: z.string().max(60).nullable(),
  model: z.string().max(60).nullable(),
  year: z.number().int().min(1980).max(2100).nullable(),
  category: z.enum(CATEGORIES).nullable(),
  keyword: z.string().max(100).nullable(),
  partNumber: z.string().max(60).nullable(),
});

export type ParsedSearch = z.infer<typeof parsedSchema>;

function buildClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new AppError(503, "AI_NOT_CONFIGURED", "Pencarian AI belum aktif. Kunci API belum diisi.");
  }
  // Timeout pendek: pencarian AI tidak boleh membuat kasir menunggu lama.
  return new Anthropic({ apiKey, timeout: 8_000, maxRetries: 1 });
}

/**
 * Mengubah kalimat bebas (mis. "kampas rem depan Avanza 2015") menjadi filter terstruktur.
 * Output model hanya dipakai bila lolos validasi schema; hasil pencarian tetap dari database.
 */
export async function parseNaturalSearch(query: string): Promise<ParsedSearch> {
  const client = buildClient();
  const models = await db.vehicleModel.findMany({ select: { brand: true, model: true } });
  const modelList = models.map((m) => `${m.brand} ${m.model}`).join("; ");

  const system = [
    "Ubah kalimat pencarian sparepart mobil menjadi JSON.",
    "Balas HANYA objek JSON dengan kunci: brand, model, year, category, keyword, partNumber.",
    `model hanya boleh salah satu dari: ${modelList}. Jika tidak cocok, isi null.`,
    `category salah satu dari: ${CATEGORIES.join(", ")}, atau null.`,
    "Isi null untuk kunci yang tidak disebut. Jangan menambah teks lain.",
  ].join("\n");

  let text = "";
  try {
    const message = await client.messages.create({
      model: AI_SEARCH_MODEL,
      max_tokens: 300,
      output_config: { effort: "low" },
      system,
      messages: [{ role: "user", content: query }],
    });
    if (message.stop_reason !== "end_turn") {
      throw new AppError(422, "AI_PARSE_FAILED", "Kalimat tidak bisa diproses AI");
    }
    text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(503, "AI_UNAVAILABLE", "Layanan AI sedang tidak tersedia");
  }

  const match = /\{[\s\S]*\}/.exec(text);
  if (!match) throw new AppError(422, "AI_PARSE_FAILED", "Kalimat tidak bisa diproses AI");
  let json: unknown;
  try {
    json = JSON.parse(match[0]);
  } catch {
    throw new AppError(422, "AI_PARSE_FAILED", "Kalimat tidak bisa diproses AI");
  }
  const parsed = parsedSchema.safeParse(json);
  if (!parsed.success) throw new AppError(422, "AI_PARSE_FAILED", "Kalimat tidak bisa diproses AI");
  return parsed.data;
}

export type AiSearchResult = {
  source: "ai" | "demo";
  parsed: ParsedSearch;
  /** Penjelasan singkat untuk pengguna, mis. "kategori rem, posisi depan, Toyota Avanza, tahun 2015". */
  interpretation: string;
  items: PartSearchResult[];
  total: number;
};

/** Menjelaskan filter yang terbaca. Dipakai bersama oleh mode live dan demo. */
export function describeInterpretation(parsed: ParsedSearch, extra: { position?: string | null } = {}): string {
  const phrases: string[] = [];
  if (parsed.category) phrases.push(`kategori ${CATEGORY_LABEL[parsed.category].toLowerCase()}`);
  if (extra.position) phrases.push(`posisi ${extra.position}`);
  const vehicle = [parsed.brand, parsed.model].filter(Boolean).join(" ");
  if (vehicle) phrases.push(vehicle);
  if (parsed.year) phrases.push(`tahun ${parsed.year}`);
  if (phrases.length === 0 && parsed.keyword) phrases.push(`kata kunci ${parsed.keyword}`);
  return phrases.length > 0 ? phrases.join(", ") : "belum ada filter yang terbaca dari kalimat ini";
}

export async function aiSearch(query: string): Promise<AiSearchResult> {
  const parsed = await parseNaturalSearch(query);
  const result = await searchParts({
    q: parsed.keyword ?? parsed.partNumber ?? undefined,
    brand: parsed.brand ?? undefined,
    model: parsed.model ?? undefined,
    year: parsed.year ?? undefined,
    category: parsed.category ?? undefined,
    limit: 20,
  });
  return { source: "ai", parsed, interpretation: describeInterpretation(parsed), ...result };
}
