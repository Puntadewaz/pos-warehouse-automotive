import type { PartCategory } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { compareText } from "@/lib/text";
import { describeInterpretation, type AiSearchResult, type ParsedSearch } from "@/services/ai-search";
import { searchParts, type PartSearchInput, type PartSearchResult } from "@/services/catalog";

/**
 * Pencarian AI versi demo: tanpa API key dan tanpa memanggil layanan AI.
 * Kalimat dibaca dengan aturan kata kunci sederhana (merk/model, tahun, kategori, posisi).
 * Kandidat diambil dari database, lalu diurutkan menurut kecocokan kata di nama part.
 * Input dan data yang sama selalu menghasilkan urutan yang sama.
 */

export type VehicleRef = { brand: string; model: string };

export type DemoInterpretation = {
  parsed: ParsedSearch;
  position: "depan" | "belakang" | null;
  keywords: string[];
};

const MAX_RESULTS = 20;
// Ukuran halaman harus sama dengan batas catalog (MAX_LIMIT = 50).
const PAGE_SIZE = 50;
const MAX_CANDIDATES = 500;

const STOPWORDS = new Set(["untuk", "yang", "dan", "di", "buat", "cari", "tolong", "mobil", "saya", "mau", "ada", "apa", "dengan", "pada"]);

// Kata yang jelas menunjuk ke satu kategori. Kata lain tetap dipakai sebagai kata kunci nama part.
const CATEGORY_HINTS = new Map<string, PartCategory>([
  ["rem", "REM"],
  ["kampas", "REM"],
  ["piringan", "REM"],
  ["caliper", "REM"],
  ["tromol", "REM"],
  ["mesin", "MESIN"],
  ["busi", "MESIN"],
  ["timing", "MESIN"],
  ["piston", "MESIN"],
  ["shockbreaker", "KAKI_KAKI"],
  ["shock", "KAKI_KAKI"],
  ["aki", "KELISTRIKAN"],
  ["oli", "FILTER_OLI"],
  ["filter", "FILTER_OLI"],
]);

const POSITIONS = new Set(["depan", "belakang"]);

function tokenize(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

function containsSequence(tokens: string[], phrase: string[]): boolean {
  if (phrase.length === 0) return false;
  for (let i = 0; i + phrase.length <= tokens.length; i++) {
    if (phrase.every((word, j) => tokens[i + j] === word)) return true;
  }
  return false;
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

/** Membaca kalimat bebas menjadi filter. Murni: tidak menyentuh database. */
export function parseDemoQuery(query: string, vehicles: VehicleRef[]): DemoInterpretation {
  const tokens = tokenize(query);

  const modelRef = vehicles.find((v) => containsSequence(tokens, tokenize(v.model))) ?? null;
  const brand = modelRef?.brand ?? vehicles.find((v) => containsSequence(tokens, tokenize(v.brand)))?.brand ?? null;
  const model = modelRef?.model ?? null;

  const yearToken = tokens.find((t) => /^\d{4}$/.test(t) && Number(t) >= 1980 && Number(t) <= 2100);
  const year = yearToken ? Number(yearToken) : null;

  const category = tokens.map((t) => CATEGORY_HINTS.get(t)).find((c) => c !== undefined) ?? null;
  const position = (tokens.find((t) => POSITIONS.has(t)) ?? null) as DemoInterpretation["position"];

  const vehicleTokens = new Set([...tokenize(brand ?? ""), ...tokenize(model ?? "")]);
  const keywords = unique(tokens.filter((t) => t !== yearToken && !STOPWORDS.has(t) && !vehicleTokens.has(t)));

  return {
    parsed: {
      brand,
      model,
      year,
      category,
      keyword: keywords.length > 0 ? keywords.join(" ") : null,
      partNumber: null,
    },
    position,
    keywords,
  };
}

function partCodes(item: Pick<PartSearchResult, "oemNumber" | "aftermarketNumber">): string[] {
  return [item.oemNumber, item.aftermarketNumber ?? ""].map((code) => code.toLowerCase().replace(/[^a-z0-9]/g, ""));
}

/**
 * Skor kecocokan: 1 per kata kunci yang menjadi awalan kata di nama part,
 * 2 bila kata kunci berisi angka dan cocok dengan nomor part.
 */
export function scoreItem(item: Pick<PartSearchResult, "name" | "oemNumber" | "aftermarketNumber">, keywords: string[]): number {
  const nameWords = tokenize(item.name);
  const codes = partCodes(item);
  let score = 0;
  for (const keyword of keywords) {
    if (nameWords.some((word) => word.startsWith(keyword))) score += 1;
    else if (/\d/.test(keyword) && codes.some((code) => code.includes(keyword))) score += 2;
  }
  return score;
}

/**
 * Tanpa kata kunci, urutan asal dipertahankan. Dengan kata kunci, hanya yang cocok.
 * Urutan: skor tertinggi, lalu nama yang lebih ringkas (lebih sedikit kata), lalu nama dan id.
 */
export function rankCandidates<T extends Pick<PartSearchResult, "id" | "name" | "oemNumber" | "aftermarketNumber">>(
  items: T[],
  keywords: string[],
): T[] {
  if (keywords.length === 0) return items;
  return items
    .map((item) => ({ item, score: scoreItem(item, keywords), words: tokenize(item.name).length }))
    .filter((row) => row.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.words - b.words ||
        compareText(a.item.name, b.item.name) ||
        compareText(a.item.id, b.item.id),
    )
    .map((row) => row.item);
}

async function fetchCandidates(filter: PartSearchInput): Promise<PartSearchResult[]> {
  const items: PartSearchResult[] = [];
  while (items.length < MAX_CANDIDATES) {
    const page = await searchParts({ ...filter, limit: PAGE_SIZE, offset: items.length });
    items.push(...page.items);
    if (page.items.length === 0 || items.length >= page.total) break;
  }
  return items;
}

export async function demoSearch(query: string): Promise<AiSearchResult> {
  const vehicles = await db.vehicleModel.findMany({ select: { brand: true, model: true }, orderBy: [{ brand: "asc" }, { model: "asc" }] });
  const interpreted = parseDemoQuery(query, vehicles);
  const { parsed } = interpreted;

  const candidates = await fetchCandidates({
    brand: parsed.brand ?? undefined,
    model: parsed.model ?? undefined,
    year: parsed.year ?? undefined,
    category: parsed.category ?? undefined,
  });
  const ranked = rankCandidates(candidates, interpreted.keywords);

  return {
    source: "demo",
    parsed,
    interpretation: describeInterpretation(parsed, { position: interpreted.position }),
    items: ranked.slice(0, MAX_RESULTS),
    total: ranked.length,
  };
}
