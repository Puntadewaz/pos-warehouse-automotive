"use client";

import Link from "next/link";
import { useState } from "react";
import { apiPost } from "@/lib/api-client";
import { btnPrimary, inputCls, Notice, tableCls, tdCls, thCls, CATEGORY_LABEL } from "@/components/ui";
import { formatIdr } from "@/lib/api-client";

type AiResult = {
  parsed: { brand: string | null; model: string | null; year: number | null; category: string | null; keyword: string | null; partNumber: string | null };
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

const EXAMPLE = "kampas rem depan Avanza 2015";

/** Pencarian bahasa biasa. Jika AI belum aktif, pengguna diarahkan ke pencarian biasa (tidak diam-diam gagal). */
export function AiSearch() {
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<{ tone: "error" | "info"; text: string; fallbackQ?: string } | null>(null);
  const [result, setResult] = useState<AiResult | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setPending(true);
    setNotice(null);
    setResult(null);
    const response = await apiPost<AiResult>("/api/ai/search", { query: query.trim() });
    setPending(false);
    if (response.ok) {
      setResult(response.data);
      return;
    }
    setNotice({
      tone: response.code === "AI_NOT_CONFIGURED" ? "info" : "error",
      text: response.message,
      fallbackQ: query.trim(),
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row" role="search">
        <label htmlFor="ai-query" className="sr-only">Cari dengan bahasa biasa</label>
        <input
          id="ai-query"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Coba: "${EXAMPLE}"`}
          maxLength={300}
          className={inputCls}
        />
        <button type="submit" disabled={pending || query.trim().length < 2} className={btnPrimary}>
          {pending ? "Mencari…" : "Cari dengan AI"}
        </button>
      </form>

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
          <p className="text-xs text-muted">
            Ditafsirkan sebagai:{" "}
            {[result.parsed.brand, result.parsed.model, result.parsed.year, result.parsed.category ? CATEGORY_LABEL[result.parsed.category] : null, result.parsed.keyword]
              .filter(Boolean)
              .join(" · ") || "tidak ada filter yang terbaca"}
          </p>
          <div className="overflow-x-auto rounded-xl border border-line">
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
