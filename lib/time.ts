// Operasional toko memakai WIB (UTC+7). Batas "hari ini" dihitung dari WIB,
// bukan dari zona waktu server.
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/**
 * Tanggal format Indonesia singkat, mis. "2 Jan 2027". Memakai UTC karena kolom @db.Date
 * disimpan sebagai UTC midnight, sehingga hasilnya sama di server mana pun.
 */
export function formatDateIdShort(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS_ID[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function wibParts(now: Date): { y: number; m: number; d: number } {
  const shifted = new Date(now.getTime() + WIB_OFFSET_MS);
  return {
    y: shifted.getUTCFullYear(),
    m: shifted.getUTCMonth(),
    d: shifted.getUTCDate(),
  };
}

/** Awal hari ini (00:00 WIB) sebagai instant. */
export function startOfTodayWib(now: Date = new Date()): Date {
  const { y, m, d } = wibParts(now);
  return new Date(Date.UTC(y, m, d) - WIB_OFFSET_MS);
}

/** Tanggal WIB sebagai "YYYY-MM-DD", format yang sama dengan input tanggal HTML. */
export function wibDateOnly(now: Date = new Date()): string {
  const { y, m, d } = wibParts(now);
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Tanggal hari ini (WIB) sebagai UTC midnight, sesuai kolom @db.Date. */
export function todayWibDate(now: Date = new Date()): Date {
  const { y, m, d } = wibParts(now);
  return new Date(Date.UTC(y, m, d));
}

/** Format YYYYMMDD berdasarkan tanggal WIB, dipakai untuk nomor nota. */
export function wibDateCompact(now: Date = new Date()): string {
  const { y, m, d } = wibParts(now);
  return `${y}${String(m + 1).padStart(2, "0")}${String(d).padStart(2, "0")}`;
}

/** Parse "YYYY-MM-DD" menjadi UTC midnight; null jika format/tanggal tidak valid. */
export function parseDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return null;
  }
  return date;
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
