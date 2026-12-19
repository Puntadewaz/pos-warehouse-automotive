import Link from "next/link";
import { db } from "@/lib/db";
import { listMovementHistory } from "@/services/opname";
import { parseMovementFilter, MOVEMENT_PERIODS } from "@/lib/movement-filter";
import { StockInForm } from "@/components/stock-in-form";
import { btnSecondary, Card, Empty, inputCls, labelCls, PageHeader, StatusText, tableCls, tableWrapCls, tdCls, thCls } from "@/components/ui";
import { CopyIcon } from "@/components/icons";

const TYPE_TEXT: Record<string, string> = { IN: "Masuk", SALE: "Keluar", ADJUSTMENT: "Penyesuaian" };
const TYPE_TONE: Record<string, "ok" | "warn" | "info"> = { IN: "ok", SALE: "warn", ADJUSTMENT: "info" };
const CHIPS = [
  { value: "semua", label: "Semua" },
  { value: "masuk", label: "Masuk" },
  { value: "keluar", label: "Keluar" },
  { value: "penyesuaian", label: "Penyesuaian" },
];
const PERIOD_LABEL: Record<string, string> = { "7": "7 hari terakhir", "30": "30 hari terakhir", all: "Semua waktu" };
const ROW_LIMIT = 200;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function toQuery(input: SearchParams extends Promise<infer T> ? T : never): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string") params.set(key, value);
  }
  return params;
}

export default async function MovementsPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const query = toQuery(raw);
  const filter = parseMovementFilter(query);
  const [movements, parts] = await Promise.all([
    listMovementHistory({ ...filter, limit: ROW_LIMIT }),
    db.part.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const exportHref = `/api/stock/movements/export?${new URLSearchParams({ jenis: filter.chip, periode: filter.period, ...(filter.q ? { q: filter.q } : {}) })}`;

  function chipHref(value: string) {
    const params = new URLSearchParams({ jenis: value, periode: filter.period });
    if (filter.q) params.set("q", filter.q);
    return `/stock/movements?${params}`;
  }

  return (
    <>
      <PageHeader
        title="Riwayat stok"
        description="Semua masuk, keluar, dan penyesuaian stok. Saldo dihitung setelah tiap transaksi."
        action={
          <a href={exportHref} className={btnSecondary}>
            <CopyIcon className="size-4" />
            Ekspor CSV
          </a>
        }
      />

      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        <input type="hidden" name="jenis" value={filter.chip} />
        <div className="min-w-[220px] flex-1">
          <label htmlFor="q" className={labelCls}>Cari nama atau kode rak</label>
          <input id="q" name="q" type="search" defaultValue={filter.q ?? ""} placeholder="Cari nama part atau rak" className={inputCls} />
        </div>
        <div>
          <label htmlFor="periode" className={labelCls}>Periode</label>
          <select id="periode" name="periode" defaultValue={filter.period} className={inputCls}>
            {MOVEMENT_PERIODS.map((p) => (
              <option key={p} value={p}>{PERIOD_LABEL[p]}</option>
            ))}
          </select>
        </div>
        <button type="submit" className={btnSecondary}>Terapkan</button>
      </form>

      <nav aria-label="Filter jenis" className="mb-6 flex flex-wrap gap-2">
        {CHIPS.map((chip) => {
          const active = chip.value === filter.chip;
          return (
            <Link
              key={chip.value}
              href={chipHref(chip.value)}
              aria-current={active ? "true" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${
                active ? "border-accent bg-accent-soft text-accent" : "border-control text-fg-2 hover:border-accent hover:text-fg"
              }`}
            >
              {chip.label}
            </Link>
          );
        })}
      </nav>

      {movements.length === 0 ? (
        <Empty text="Tidak ada pergerakan stok untuk filter ini." />
      ) : (
        <div className={tableWrapCls}>
          <table className={tableCls}>
            <caption className="px-5 pt-4 pb-2 text-left text-meta text-muted">
              Terbaru di atas · {movements.length} pergerakan{movements.length === ROW_LIMIT ? ` (batas ${ROW_LIMIT}, persempit filter)` : ""}
            </caption>
            <thead>
              <tr>
                <th className={thCls}>Waktu</th>
                <th className={thCls}>Part</th>
                <th className={thCls}>Jenis</th>
                <th className={`${thCls} text-right`}>Qty</th>
                <th className={`${thCls} text-right`}>Saldo</th>
                <th className={thCls}>Referensi</th>
                <th className={thCls}>Oleh</th>
                <th className={thCls}>Alasan</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className={`${tdCls} text-xs text-muted`}>{m.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "short" })}</td>
                  <td className={tdCls}>{m.partName} <span className="font-mono text-xs text-muted">{m.rack}</span></td>
                  <td className={tdCls}><StatusText tone={TYPE_TONE[m.type]}>{TYPE_TEXT[m.type]}</StatusText></td>
                  <td className={`${tdCls} text-right tabular-nums ${m.qty < 0 ? "text-danger" : "text-ok"}`}>{m.qty > 0 ? "+" : ""}{m.qty}</td>
                  <td className={`${tdCls} text-right tabular-nums`}>{m.balanceAfter}</td>
                  <td className={`${tdCls} font-mono text-xs text-fg-2`}>{m.reference}</td>
                  <td className={tdCls}>{m.actorName ?? "–"}</td>
                  <td className={`${tdCls} text-muted`}>{m.reason ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Card className="mt-6">
        <h2 className="mb-3 text-sm font-semibold">Catat barang masuk</h2>
        <StockInForm parts={parts} />
      </Card>
    </>
  );
}
