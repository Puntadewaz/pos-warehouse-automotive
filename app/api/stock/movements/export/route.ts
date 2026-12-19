import { NextResponse } from "next/server";
import { handleRoute } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { formatDateIdShort } from "@/lib/time";
import { listMovementHistory } from "@/services/opname";
import { parseMovementFilter } from "@/lib/movement-filter";

const TYPE_TEXT: Record<string, string> = { IN: "Masuk", SALE: "Keluar", ADJUSTMENT: "Penyesuaian" };

/** Tanda rumus spreadsheet (= + - @) di depan teks dinetralkan agar tidak dieksekusi Excel. */
function csvCell(value: string | number): string {
  if (typeof value === "number") return String(value);
  let text = value;
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

// Ekspor CSV riwayat stok dengan filter yang sama dengan layar. Hanya membaca.
export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireUser();
    const filter = parseMovementFilter(new URL(request.url).searchParams);
    const rows = await listMovementHistory({ ...filter, limit: 1000 });
    const header = ["Waktu", "Jenis", "Part", "Rak", "Qty", "Saldo", "Referensi", "Oleh", "Alasan"];
    const lines = rows.map((r) =>
      [
        csvCell(`${formatDateIdShort(r.createdAt)} ${r.createdAt.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })}`),
        csvCell(TYPE_TEXT[r.type] ?? r.type),
        csvCell(r.partName),
        csvCell(r.rack),
        csvCell(r.qty),
        csvCell(r.balanceAfter),
        csvCell(r.reference),
        csvCell(r.actorName ?? "–"),
        csvCell(r.reason ?? "–"),
      ].join(","),
    );
    const body = `﻿${[header.map((h) => csvCell(h)).join(","), ...lines].join("\r\n")}\r\n`;
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="riwayat-stok.csv"',
        "Cache-Control": "no-store",
      },
    });
  });
}
