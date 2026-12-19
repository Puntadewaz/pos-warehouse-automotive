"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, apiPut, formatIdr, newIdempotencyKey } from "@/lib/api-client";
import {
  btnPrimary,
  btnSecondary,
  Card,
  CardHeader,
  inputCls,
  labelCls,
  Notice,
  segCls,
  segItemCls,
  ShelfCode,
  TYPE_LABEL,
  tableCls,
  tableWrapCls,
  tdCls,
  thCls,
} from "@/components/ui";
import { SearchIcon, TrashIcon } from "@/components/icons";

type Customer = { id: string; name: string; type: "RETAIL" | "WORKSHOP" | "WHOLESALE" };
type PartOption = { id: string; name: string; oemNumber: string; rack: string; stock: number; prices: { retail: number; workshop: number; wholesale: number } };
type Line = { part: PartOption; qty: number };

const PRICE_KEY = { RETAIL: "retail", WORKSHOP: "workshop", WHOLESALE: "wholesale" } as const;

/**
 * Form nota. Kiri: cari part dan isi nota. Kanan: pembeli, pembayaran, dan ringkasan total.
 * Harga mengikuti jenis pembeli (satu sumber: PRICE_KEY), tidak ada pemilih harga per nota.
 */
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
  const [draftNote, setDraftNote] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);

  // Pulihkan draf nota pengguna. Stok dan harga di draf adalah snapshot lama, jadi diberi peringatan.
  useEffect(() => {
    let cancelled = false;
    apiGet<{ payload: { customerId: string | null; paymentTerm: "CASH" | "CREDIT"; dueDate: string | null; lines: Line[] } | null }>("/api/drafts/SALE").then((res) => {
      if (cancelled || !res.ok || !res.data.payload || res.data.payload.lines.length === 0) return;
      const draft = res.data.payload;
      if (draft.customerId && customers.some((c) => c.id === draft.customerId)) setCustomerId(draft.customerId);
      setPaymentTerm(draft.paymentTerm);
      setDueDate(draft.dueDate ?? "");
      setLines(draft.lines);
      setRestored(true);
    });
    return () => {
      cancelled = true;
    };
    // Hanya saat form dibuka; customers tidak berubah selama sesi form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveDraftNow() {
    setDraftNote(null);
    const res = await apiPut<{ updatedAt: string }>("/api/drafts/SALE", {
      customerId: customerId || null,
      paymentTerm,
      dueDate: paymentTerm === "CREDIT" ? dueDate || null : null,
      lines: lines.map((l) => ({ part: { ...l.part }, qty: l.qty })),
    });
    setDraftNote(res.ok ? "Draf tersimpan. Stok belum berkurang." : res.message);
  }

  const customer = customers.find((c) => c.id === customerId);
  const priceKey = customer ? PRICE_KEY[customer.type] : "retail";
  const total = useMemo(() => lines.reduce((sum, l) => sum + l.part.prices[priceKey] * l.qty, 0), [lines, priceKey]);
  const stockOk = lines.every((l) => l.qty <= l.part.stock);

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
      setRestored(false);
      setDraftNote(null);
      void apiPut("/api/drafts/SALE", { customerId: null, paymentTerm: "CASH", dueDate: null, lines: [] });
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
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-5">
        <Card flush>
          <div className="px-5 pt-5 pb-4">
            <label htmlFor="item-search" className={labelCls}>Tambah barang (nama atau nomor part)</label>
            <div className="relative">
              <SearchIcon aria-hidden="true" className="pointer-events-none absolute bottom-3.5 left-3.5 size-4 text-muted" />
              <input
                id="item-search"
                value={search}
                onChange={(e) => runSearch(e.target.value)}
                className={`${inputCls} pl-10`}
                autoComplete="off"
              />
            </div>
            {options.length > 0 ? (
              <ul className="mt-2 divide-y divide-line overflow-hidden rounded-control border border-line" role="listbox">
                {options.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => addLine(o)}
                      className="flex min-h-11 w-full items-center justify-between gap-3 bg-raised px-3.5 py-2 text-left text-sm transition-colors duration-150 hover:bg-sunken"
                    >
                      <span className="min-w-0">
                        <span className="font-semibold text-fg">{o.name}</span>{" "}
                        <span className="font-mono text-xs text-muted">{o.oemNumber}</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-muted">stok {o.stock}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </Card>

        <Card flush>
          <CardHeader title="Isi nota" meta={`${lines.length} jenis barang`} />
          <div className={`${tableWrapCls} rounded-none border-0`}>
            <table className={tableCls}>
              <thead>
                <tr>
                  <th className={thCls}>Part</th>
                  <th className={`${thCls} text-right`}>Harga</th>
                  <th className={`${thCls} text-right`}>Qty</th>
                  <th className={`${thCls} text-right`}>Subtotal</th>
                  <th className={thCls}><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {lines.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-meta text-muted">Belum ada barang.</td></tr>
                ) : (
                  lines.map((l) => {
                    const overStock = l.qty > l.part.stock;
                    return (
                      <tr key={l.part.id}>
                        <td className={tdCls}>
                          <p className="font-semibold text-fg">{l.part.name}</p>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="font-mono text-xs text-muted">{l.part.oemNumber}</span>
                            <ShelfCode code={l.part.rack} />
                          </div>
                        </td>
                        <td className={`${tdCls} text-right tabular-nums`}>{formatIdr(l.part.prices[priceKey])}</td>
                        <td className={`${tdCls} text-right`}>
                          <input
                            aria-label={`Qty ${l.part.name}`}
                            aria-invalid={overStock || undefined}
                            type="number"
                            min={1}
                            max={l.part.stock}
                            value={l.qty}
                            onChange={(e) => {
                              const qty = Math.max(1, Math.floor(Number(e.target.value) || 1));
                              setLines((prev) => prev.map((x) => (x.part.id === l.part.id ? { ...x, qty } : x)));
                            }}
                            className={`${inputCls} ml-auto w-24 text-right tabular-nums`}
                          />
                          {overStock ? <p className="mt-1 text-xs font-semibold text-danger">Stok sisa {l.part.stock}</p> : null}
                        </td>
                        <td className={`${tdCls} text-right tabular-nums`}>{formatIdr(l.part.prices[priceKey] * l.qty)}</td>
                        <td className={`${tdCls} text-right`}>
                          <button
                            type="button"
                            aria-label={`Hapus ${l.part.name}`}
                            onClick={() => setLines((prev) => prev.filter((x) => x.part.id !== l.part.id))}
                            className="inline-flex size-11 items-center justify-center rounded-control text-muted transition-colors duration-150 ease-soft hover:bg-raised hover:text-danger"
                          >
                            <TrashIcon className="size-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card className="sticky top-6 space-y-5">
        <div>
          <label htmlFor="customer" className={labelCls}>Pelanggan</label>
          <select id="customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={inputCls}>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>{c.name} · {TYPE_LABEL[c.type]}</option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-muted">Harga mengikuti jenis pembeli: {customer ? TYPE_LABEL[customer.type] : "-"}.</p>
        </div>

        <div>
          <span className={labelCls}>Pembayaran</span>
          <div className={segCls} role="radiogroup" aria-label="Jenis pembayaran">
            {(["CASH", "CREDIT"] as const).map((term) => (
              <button
                key={term}
                type="button"
                role="radio"
                aria-checked={paymentTerm === term}
                onClick={() => setPaymentTerm(term)}
                className={segItemCls(paymentTerm === term)}
              >
                {term === "CASH" ? "Tunai" : "Tempo"}
              </button>
            ))}
          </div>
          {paymentTerm === "CREDIT" ? (
            <div className="mt-3">
              <label htmlFor="due" className={labelCls}>Jatuh tempo</label>
              <input id="due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
              {fieldErrors.dueDate ? <p className="mt-1 text-xs font-semibold text-danger">{fieldErrors.dueDate[0]}</p> : null}
            </div>
          ) : null}
        </div>

        <div className="border-t border-line pt-5">
          <p className="text-meta text-muted">Total</p>
          <p className="mt-1 font-display text-kpi font-bold tabular-nums text-fg">{formatIdr(total)}</p>
          <p className="mt-2 text-xs text-muted">{lines.length} jenis barang · stok berkurang otomatis saat disimpan</p>
          {lines.length > 0 && stockOk ? <p className="mt-2 text-xs font-semibold text-ok">Stok cukup untuk semua item</p> : null}
        </div>

        {error ? <Notice tone="error">{error}</Notice> : null}
        {done ? <Notice tone="ok">{done}</Notice> : null}
        <button type="button" disabled={pending || lines.length === 0 || !customerId} onClick={submit} className={`${btnPrimary} w-full`}>
          {pending ? "Menyimpan…" : "Simpan nota"}
        </button>
        <button type="button" disabled={pending || lines.length === 0} onClick={() => void saveDraftNow()} className={`${btnSecondary} w-full`}>
          Simpan sebagai draf
        </button>
        <button
          type="button"
          disabled={pending || lines.length === 0}
          onClick={() => {
            setLines([]);
            setRestored(false);
            setDraftNote(null);
          }}
          className="min-h-11 text-sm font-semibold text-fg-2 hover:text-fg disabled:opacity-40"
        >
          Batalkan nota
        </button>
        {draftNote ? <p role="status" className="text-xs text-muted">{draftNote}</p> : null}
        {restored ? <p className="text-xs text-warn">Draf dipulihkan. Stok dan harga bisa sudah berubah, periksa sebelum menyimpan.</p> : null}
        {done ? (
          <button type="button" className={`${btnSecondary} w-full`} onClick={() => { setLines([]); setDone(null); }}>
            Nota baru
          </button>
        ) : null}
      </Card>
    </div>
  );
}
