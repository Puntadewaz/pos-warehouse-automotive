import { addDays } from "@/lib/time";
import type { MovementHistoryFilter, MovementTypeFilter } from "@/services/opname";

export const MOVEMENT_TYPES: Record<string, MovementTypeFilter> = { masuk: "IN", keluar: "SALE", penyesuaian: "ADJUSTMENT" };
export const MOVEMENT_PERIODS = ["7", "30", "all"] as const;
export type MovementPeriod = (typeof MOVEMENT_PERIODS)[number];

/** Membaca query string riwayat stok. Nilai tak dikenal diabaikan, bukan error. */
export function parseMovementFilter(params: URLSearchParams): MovementHistoryFilter & { period: MovementPeriod; chip: string } {
  const chip = params.get("jenis") ?? "semua";
  const period = (MOVEMENT_PERIODS as readonly string[]).includes(params.get("periode") ?? "") ? (params.get("periode") as MovementPeriod) : "7";
  const q = (params.get("q") ?? "").slice(0, 100);
  return {
    type: MOVEMENT_TYPES[chip],
    q: q || undefined,
    since: period === "all" ? undefined : addDays(new Date(), -Number(period)),
    period,
    chip,
  };
}
