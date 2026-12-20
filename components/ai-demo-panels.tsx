"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { apiGet } from "@/lib/api-client";
import { formatRupiah } from "@/lib/money";
import { btnAi, btnGhost, btnSecondary, Card, DemoTag, Empty, Notice } from "@/components/ui";
import { CheckIcon, CopyIcon } from "@/components/icons";
import type { DunningDraft, StockAlert } from "@/services/paket-pintar";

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
          <button type="button" onClick={() => void load()} className={btnAi}>
            {actionLabel}
          </button>
        ) : null}

        {state.status === "loading" ? (
          <div className="space-y-2 motion-safe:animate-pulse" role="status" aria-live="polite">
            <span className="sr-only">Menyiapkan contoh…</span>
            <div className="h-4 w-full rounded bg-sunken" />
            <div className="h-4 w-4/5 rounded bg-sunken" />
            <div className="h-4 w-3/5 rounded bg-sunken" />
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

/**
 * Panel draf tagihan WA (mockup 05-piutang.png), kolom kanan halaman Piutang.
 * Hasil tampil satu draf per kali; "Draf berikutnya" berpindah antar bengkel. Tidak ada pengiriman.
 */
type DraftsState = Exclude<LoadState<{ drafts: DunningDraft[] }>, { status: "idle" }>;

async function fetchDunningDrafts(): Promise<DraftsState> {
  const response = await apiGet<{ drafts: DunningDraft[] }>("/api/ai/demo/dunning-drafts");
  return response.ok ? { status: "ready", data: response.data } : { status: "error", message: response.message };
}

export function DunningPanel() {
  const [state, setState] = useState<DraftsState>({ status: "loading" });
  const [index, setIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  // Draf langsung dimuat saat panel tampil, seperti mockup 05. Tidak menunggu klik.
  useEffect(() => {
    let active = true;
    void fetchDunningDrafts().then((next) => {
      if (!active) return;
      setIndex(0);
      setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    setState({ status: "loading" });
    setCopied(false);
    const next = await fetchDunningDrafts();
    setIndex(0);
    setState(next);
  }, []);

  if (state.status === "loading") {
    return (
      <div className="space-y-2 motion-safe:animate-pulse" role="status" aria-live="polite" aria-busy="true">
        <span className="sr-only">Menyiapkan contoh…</span>
        <div className="h-4 w-3/5 rounded bg-sunken" />
        <div className="h-24 w-full rounded bg-sunken" />
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-3">
        <Notice tone="error">{state.message}</Notice>
        <button type="button" onClick={() => void load()} className={btnGhost}>Coba lagi</button>
      </div>
    );
  }

  const { drafts } = state.data;
  if (drafts.length === 0) {
    return (
      <div className="space-y-3">
        <Empty text="Tidak ada bengkel dengan sisa tagihan." />
        <button type="button" onClick={() => void load()} className="text-xs text-accent underline">Muat ulang</button>
      </div>
    );
  }

  const draft = drafts[index % drafts.length];

  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(draft.message);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Draf pesan tagihan WA</h2>
        <DemoTag />
      </div>
      <p className="mt-1 text-xs text-muted">
        Untuk {draft.customerName} · sisa {formatRupiah(draft.totalOutstanding)}
        {draft.overdueTotal > 0 ? ` · lewat jatuh tempo ${formatRupiah(draft.overdueTotal)}` : " · belum lewat jatuh tempo"}
      </p>
      <div className="mt-4 whitespace-pre-line rounded-control bg-raised p-4 text-sm leading-relaxed text-fg-2">{draft.message}</div>
      <button type="button" onClick={() => void copyDraft()} className={`${btnSecondary} mt-4 w-full`}>
        {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
        {copied ? "Tersalin" : "Salin draf"}
      </button>
      {/* Demo: hanya membuka WhatsApp dengan teks draf. Tidak ada pengiriman dari sistem. */}
      <a
        href={`https://wa.me/?text=${encodeURIComponent(draft.message)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`${btnGhost} mt-2 w-full`}
      >
        Buka di WhatsApp
      </a>
      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted">
        <span>Draf {(index % drafts.length) + 1} dari {drafts.length} · dibuat dari data contoh, periksa sebelum dikirim</span>
        {drafts.length > 1 ? (
          <button
            type="button"
            onClick={() => {
              setIndex((value) => value + 1);
              setCopied(false);
            }}
            className={`${btnAi} shrink-0 min-h-11`}
          >
            Draf berikutnya
          </button>
        ) : null}
      </div>
    </Card>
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
