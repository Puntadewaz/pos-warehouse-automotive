"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { apiPost, formatIdr } from "@/lib/api-client";
import { DEMO_EXAMPLE_QUERIES } from "@/lib/ai-mode";
import { SparkleIcon } from "@/components/icons";
import { btnPrimary, Card, DemoTag, inputCls, Notice, tableCls, tdCls, thCls } from "@/components/ui";

type AiResult = {
  source: "ai" | "demo";
  interpretation: string;
  items: {
    id: string;
    name: string;
    category: string;
    oemNumber: string;
    rack: string;
    stock: number;
    prices: { retail: number; workshop: number; wholesale: number };
  }[];
  total: number;
};

/**
 * Pintu masuk pencarian AI. Sekunder: hanya tombol kecil di bawah pencarian biasa,
 * panel AI terbuka saat diklik dan tertutup secara default.
 */
export function AiSearchDisclosure() {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <div className="space-y-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-accent transition-colors hover:text-accent-strong hover:underline underline-offset-4"
      >
        <SparkleIcon className="size-4 shrink-0" />
        {open ? "Tutup pencarian AI" : "Coba cari dengan AI"}
      </button>
      {open ? (
        <Card>
          <div id={panelId}>
            <h2 className="mb-3 text-sm font-semibold">Cari dengan bahasa biasa</h2>
            <AiSearch />
          </div>
        </Card>
      ) : null}
    </div>
  );
}

/** Pencarian bahasa biasa. Dalam mode demo hasilnya contoh dari data seed, diberi label. */
export function AiSearch() {
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{ tone: "error" | "info"; text: string; fallbackQ?: string } | null>(null);
  const [result, setResult] = useState<AiResult | null>(null);

  async function runSearch(text: string) {
    const q = text.trim();
    if (q.length < 2) return;
    setQuery(q);
    setPending(true);
    setNotice(null);
    setResult(null);
    const response = await apiPost<AiResult>("/api/ai/search", { query: q });
    setPending(false);
    if (response.ok) {
      setResult(response.data);
      return;
    }
    setNotice({
      tone: response.code === "AI_NOT_CONFIGURED" ? "info" : "error",
      text: response.message,
      fallbackQ: q,
    });
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runSearch(query);
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row" role="search">
        <label htmlFor="ai-query" className="sr-only">Cari dengan bahasa biasa</label>
        <input
          id="ai-query"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Coba: "${DEMO_EXAMPLE_QUERIES[0]}"`}
          maxLength={300}
          className={inputCls}
        />
        <button type="submit" disabled={pending || query.trim().length < 2} className={btnPrimary}>
          {pending ? "Mencari…" : "Cari dengan AI"}
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2" aria-label="Contoh pertanyaan">
        <span className="text-xs text-muted">Contoh:</span>
        {DEMO_EXAMPLE_QUERIES.map((example) => (
          <button
            key={example}
            type="button"
            disabled={pending}
            onClick={() => void runSearch(example)}
            className="min-h-11 rounded-full border border-line px-3 text-xs text-text transition-colors hover:border-muted disabled:opacity-50"
          >
            {example}
          </button>
        ))}
      </div>

      {pending ? (
        <div className="space-y-2 motion-safe:animate-pulse" role="status" aria-live="polite">
          <span className="sr-only">Mencari…</span>
          <div className="h-4 w-2/3 rounded bg-line/60" />
          <div className="h-4 w-1/2 rounded bg-line/60" />
        </div>
      ) : null}

      {notice ? (
        <Notice tone={notice.tone}>
          {notice.text}{" "}
          {notice.fallbackQ ? (
            <Link className="underline" href={`/parts?q=${encodeURIComponent(notice.fallbackQ)}`}>
              Cari biasa
            </Link>
          ) : null}
        </Notice>
      ) : null}

      {result ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            {result.source === "demo" ? <DemoTag /> : null}
            <span>AI memahami: {result.interpretation}</span>
          </div>
          <div className="overflow-x-auto rounded-card border border-line">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th className={thCls}>Part</th>
                  <th className={thCls}>No. part</th>
                  <th className={thCls}>Rak</th>
                  <th className={`${thCls} text-right`}>Stok</th>
                  <th className={`${thCls} text-right`}>Eceran</th>
                </tr>
              </thead>
              <tbody>
                {result.items.length === 0 ? (
                  <tr><td colSpan={5} className={`${tdCls} text-center text-muted`}>Tidak ada hasil.</td></tr>
                ) : (
                  result.items.map((item) => (
                    <tr key={item.id}>
                      <td className={tdCls}>{item.name}</td>
                      <td className={`${tdCls} font-mono text-xs`}>{item.oemNumber}</td>
                      <td className={tdCls}>{item.rack}</td>
                      <td className={`${tdCls} text-right tabular-nums`}>{item.stock}</td>
                      <td className={`${tdCls} text-right tabular-nums`}>{formatIdr(item.prices.retail)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
