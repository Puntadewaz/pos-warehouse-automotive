"use client";

import { useCallback, useState, type ReactNode } from "react";
import { apiGet } from "@/lib/api-client";
import { formatRupiah } from "@/lib/money";
import { btnGhost, btnPrimary, Card, DemoTag, Empty, Notice } from "@/components/ui";
import type { DunningDraft, ReorderSuggestion, StockAlert } from "@/services/paket-pintar";

// Panel contoh fitur AI. Semua hasilnya dari data seed dan diberi label "contoh tampilan".

type LoadState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; message: string };

type DemoPanelProps<T> = {
  title: string;
  description: string;
  url: string;
  actionLabel: string;
  isEmpty: (data: T) => boolean;
  emptyText: string;
  render: (data: T) => ReactNode;
};

/** Satu panel contoh. Setiap state (awal, memuat, hasil, kosong, gagal) punya tampilan sendiri. */
function DemoPanel<T>({ title, description, url, actionLabel, isEmpty, emptyText, render }: DemoPanelProps<T>) {
  const [state, setState] = useState<LoadState<T>>({ status: "idle" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    const response = await apiGet<T>(url);
    setState(response.ok ? { status: "ready", data: response.data } : { status: "error", message: response.message });
  }, [url]);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        <DemoTag />
      </div>
      <p className="mt-1 text-xs text-muted">{description}</p>
      <div className="mt-4" aria-busy={state.status === "loading"}>
        {state.status === "idle" ? (
          <button type="button" onClick={() => void load()} className={btnPrimary}>
            {actionLabel}
          </button>
        ) : null}

        {state.status === "loading" ? (
          <div className="space-y-2 motion-safe:animate-pulse" role="status" aria-live="polite">
            <span className="sr-only">Menyiapkan contoh…</span>
            <div className="h-4 w-full rounded bg-line/60" />
            <div className="h-4 w-4/5 rounded bg-line/60" />
            <div className="h-4 w-3/5 rounded bg-line/60" />
          </div>
        ) : null}

        {state.status === "error" ? (
          <div className="space-y-3">
            <Notice tone="error">{state.message}</Notice>
            <button type="button" onClick={() => void load()} className={btnGhost}>Coba lagi</button>
          </div>
        ) : null}

        {state.status === "ready" ? (
          <div className="space-y-3">
            {isEmpty(state.data) ? <Empty text={emptyText} /> : render(state.data)}
            <button type="button" onClick={() => void load()} className="text-xs text-accent underline">Muat ulang</button>
          </div>
        ) : null}
      </div>
    </Card>
  );
}

export function DunningPanel() {
  return (
    <DemoPanel<{ drafts: DunningDraft[] }>
      title="Buat pesan tagihan (AI)"
      description="Draf pesan WA per bengkel yang masih punya sisa tagihan. Hanya ditampilkan, belum dikirim."
      url="/api/ai/demo/dunning-drafts"
      actionLabel="Buat pesan tagihan (AI)"
      emptyText="Tidak ada bengkel dengan sisa tagihan."
      isEmpty={(data) => data.drafts.length === 0}
      render={(data) => (
        <ul className="space-y-4">
          {data.drafts.map((draft) => (
            <li key={draft.customerId} className="rounded-lg bg-ink p-4">
              <p className="text-sm font-medium">{draft.customerName}</p>
              <p className="mt-0.5 text-xs text-muted">
                Sisa {formatRupiah(draft.totalOutstanding)}
                {draft.overdueTotal > 0 ? ` · lewat jatuh tempo ${formatRupiah(draft.overdueTotal)}` : ""}
              </p>
              <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">{draft.message}</div>
            </li>
          ))}
        </ul>
      )}
    />
  );
}

export function StockAlertPanel() {
  return (
    <DemoPanel<{ alerts: StockAlert[] }>
      title="Peringatan selisih stok (AI)"
      description="Part yang punya selisih pada stok opname. Untuk dicek ulang, bukan kesimpulan pasti."
      url="/api/ai/demo/stock-alerts"
      actionLabel="Lihat peringatan"
      emptyText="Tidak ada selisih opname dalam data contoh."
      isEmpty={(data) => data.alerts.length === 0}
      render={(data) => (
        <ul className="divide-y divide-line">
          {data.alerts.map((alert) => (
            <li key={alert.partId} className="py-3 text-sm">
              <p>
                {alert.partName} <span className="font-mono text-xs text-muted">{alert.rack}</span>
              </p>
              <p className="mt-1 text-xs text-muted">
                Selisih {alert.diffQty > 0 ? "+" : ""}{alert.diffQty} pcs ({formatRupiah(alert.diffValue)}) dari {alert.adjustmentCount} penyesuaian
                {alert.reasons.length > 0 ? `. Alasan: ${alert.reasons.join("; ")}` : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    />
  );
}

export function ReorderPanel() {
  return (
    <DemoPanel<{ suggestions: ReorderSuggestion[] }>
      title="Saran pesan ulang (AI)"
      description="Part di bawah stok minimum. Saran = 2 × minimum − stok sekarang."
      url="/api/ai/demo/reorder"
      actionLabel="Lihat saran"
      emptyText="Semua stok di atas minimum."
      isEmpty={(data) => data.suggestions.length === 0}
      render={(data) => (
        <ul className="divide-y divide-line">
          {data.suggestions.map((s) => (
            <li key={s.partId} className="py-3 text-sm">
              <p>
                {s.partName} <span className="font-mono text-xs text-muted">{s.rack}</span>
              </p>
              <p className="mt-1 text-xs text-muted">
                Stok {s.stock} (minimum {s.minStock}). Saran pesan <span className="font-medium text-text">{s.suggestQty} pcs</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    />
  );
}
