"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { apiGet, apiPost, formatIdr, newIdempotencyKey } from "@/lib/api-client";
import { btnGhost, btnPrimary, inputCls, labelCls, Notice, TYPE_LABEL } from "@/components/ui";

type Customer = { id: string; name: string; type: "RETAIL" | "WORKSHOP" | "WHOLESALE" };
type PartOption = { id: string; name: string; oemNumber: string; rack: string; stock: number; prices: { retail: number; workshop: number; wholesale: number } };
type Line = { part: PartOption; qty: number };

const PRICE_KEY = { RETAIL: "retail", WORKSHOP: "workshop", WHOLESALE: "wholesale" } as const;

export function SaleForm({ customers }: { customers: Customer[] }) {
  const router = useRouter();
  // Kunci idempotensi dibuat sekali per form; klik ganda atau retry tidak membuat nota kedua.
  const [idempotencyKey] = useState(() => newIdempotencyKey());
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [paymentTerm, setPaymentTerm] = useState<"CASH" | "CREDIT">("CASH");
  const [dueDate, setDueDate] = useState("");
  const [search, setSearch] = useState("");
  const [options, setOptions] = useState<PartOption[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [done, setDone] = useState<string | null>(null);

  const customer = customers.find((c) => c.id === customerId);
  const priceKey = customer ? PRICE_KEY[customer.type] : "retail";
  const total = useMemo(() => lines.reduce((sum, l) => sum + l.part.prices[priceKey] * l.qty, 0), [lines, priceKey]);

  async function runSearch(value: string) {
    setSearch(value);
    if (value.trim().length < 2) {
      setOptions([]);
      return;
    }
    const res = await apiGet<PartOption[]>(`/api/parts?q=${encodeURIComponent(value.trim())}&limit=8`);
    if (res.ok) setOptions(res.data);
  }

  function addLine(part: PartOption) {
    setLines((prev) => {
      const existing = prev.find((l) => l.part.id === part.id);
      if (existing) return prev.map((l) => (l.part.id === part.id ? { ...l, qty: l.qty + 1 } : l));
      return [...prev, { part, qty: 1 }];
    });
    setSearch("");
    setOptions([]);
  }

  async function submit() {
    setError(null);
    setFieldErrors({});
    setDone(null);
    setPending(true);
    const res = await apiPost<{ number: string; total: number }>("/api/sales", {
      idempotencyKey,
      customerId,
      paymentTerm,
      dueDate: paymentTerm === "CREDIT" ? dueDate || null : null,
      lines: lines.map((l) => ({ partId: l.part.id, qty: l.qty })),
    });
    setPending(false);
    if (res.ok) {
      setDone(`${res.data.number} tersimpan · total ${formatIdr(res.data.total)}`);
      router.refresh();
      return;
    }
    setError(res.message);
    setFieldErrors(res.errors);
    if (res.code === "INSUFFICIENT_STOCK" && Array.isArray(res.details)) {
      const names = (res.details as { name: string; available: number }[]).map((d) => `${d.name} (sisa ${d.available})`);
      setError(`${res.message}: ${names.join(", ")}`);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="customer" className={labelCls}>Pembeli</label>
            <select id="customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputCls}>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} · {TYPE_LABEL[c.type]}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">Harga mengikuti jenis pembeli: {customer ? TYPE_LABEL[customer.type] : "-"}.</p>
          </div>
          <div>
            <span className={labelCls}>Pembayaran</span>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Jenis pembayaran">
              {(["CASH", "CREDIT"] as const).map((term) => (
                <button
                  key={term}
                  type="button"
                  role="radio"
                  aria-checked={paymentTerm === term}
                  onClick={() => setPaymentTerm(term)}
                  className={`${paymentTerm === term ? btnPrimary : btnGhost}`}
                >
                  {term === "CASH" ? "Tunai" : "Tempo"}
                </button>
              ))}
            </div>
            {paymentTerm === "CREDIT" ? (
              <div className="mt-3">
                <label htmlFor="due" className={labelCls}>Jatuh tempo</label>
                <input id="due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
                {fieldErrors.dueDate ? <p className="mt-1 text-xs text-danger">{fieldErrors.dueDate[0]}</p> : null}
              </div>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="item-search" className={labelCls}>Tambah barang (nama atau nomor part)</label>
          <input id="item-search" value={search} onChange={(e) => runSearch(e.target.value)} className={inputCls} autoComplete="off" />
          {options.length > 0 ? (
            <ul className="mt-2 divide-y divide-line rounded-lg border border-line" role="listbox">
              {options.map((o) => (
                <li key={o.id}>
                  <button type="button" onClick={() => addLine(o)} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-ink">
                    <span>{o.name} <span className="font-mono text-xs text-muted">{o.oemNumber}</span></span>
                    <span className="tabular-nums text-muted">stok {o.stock}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs uppercase tracking-wide text-muted">
                <th className="border-b border-line px-3 py-2">Barang</th>
                <th className="border-b border-line px-3 py-2 text-right">Harga</th>
                <th className="border-b border-line px-3 py-2 text-right">Qty</th>
                <th className="border-b border-line px-3 py-2 text-right">Subtotal</th>
                <th className="border-b border-line px-3 py-2"><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody>
              {lines.length === 0 ? (
                <tr><td colSpan={5} className="px-3 py-8 text-center text-muted">Belum ada barang.</td></tr>
              ) : (
                lines.map((l) => (
                  <tr key={l.part.id}>
                    <td className="border-b border-line/60 px-3 py-3">{l.part.name}</td>
                    <td className="border-b border-line/60 px-3 py-3 text-right tabular-nums">{formatIdr(l.part.prices[priceKey])}</td>
                    <td className="border-b border-line/60 px-3 py-3 text-right">
                      <input
                        aria-label={`Qty ${l.part.name}`}
                        type="number"
                        min={1}
                        max={l.part.stock}
                        value={l.qty}
                        onChange={(e) => {
                          const qty = Math.max(1, Math.floor(Number(e.target.value) || 1));
                          setLines((prev) => prev.map((x) => (x.part.id === l.part.id ? { ...x, qty } : x)));
                        }}
                        className="min-h-9 w-20 rounded-md border border-line bg-ink px-2 text-right tabular-nums"
                      />
                      {l.qty > l.part.stock ? <p className="text-xs text-danger">Stok sisa {l.part.stock}</p> : null}
                    </td>
                    <td className="border-b border-line/60 px-3 py-3 text-right tabular-nums">{formatIdr(l.part.prices[priceKey] * l.qty)}</td>
                    <td className="border-b border-line/60 px-3 py-3 text-right">
                      <button type="button" className="text-xs text-muted underline" onClick={() => setLines((prev) => prev.filter((x) => x.part.id !== l.part.id))}>
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <aside className="h-fit space-y-4 rounded-card border border-line bg-panel p-5">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">Ringkasan nota</p>
        <p className="text-3xl font-semibold tabular-nums">{formatIdr(total)}</p>
        <p className="text-xs text-muted">{lines.length} jenis barang · stok berkurang otomatis saat disimpan</p>
        {error ? <Notice tone="error">{error}</Notice> : null}
        {done ? <Notice tone="ok">{done}</Notice> : null}
        <button type="button" disabled={pending || lines.length === 0 || !customerId} onClick={submit} className={`${btnPrimary} w-full`}>
          {pending ? "Menyimpan…" : "Simpan nota"}
        </button>
        {done ? (
          <button type="button" className={`${btnGhost} w-full`} onClick={() => { setLines([]); setDone(null); }}>
            Nota baru
          </button>
        ) : null}
      </aside>
    </div>
  );
}
