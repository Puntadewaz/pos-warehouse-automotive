"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost, newIdempotencyKey } from "@/lib/api-client";
import { btnPrimary, inputCls, labelCls, Notice } from "@/components/ui";

export function StockInForm({ parts }: { parts: { id: string; name: string }[] }) {
  const router = useRouter();
  const [idempotencyKey, setIdempotencyKey] = useState(() => newIdempotencyKey());
  const [partId, setPartId] = useState(parts[0]?.id ?? "");
  const [qty, setQty] = useState("1");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setOk(null);
    const res = await apiPost("/api/stock/in", { idempotencyKey, partId, qty: Number(qty), reason });
    setPending(false);
    if (res.ok) {
      setOk("Barang masuk dicatat.");
      setQty("1");
      setReason("");
      setIdempotencyKey(newIdempotencyKey());
      router.refresh();
    } else {
      setError(res.message);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-[2fr_1fr_2fr_auto] md:items-end" noValidate>
      <div>
        <label htmlFor="in-part" className={labelCls}>Part</label>
        <select id="in-part" value={partId} onChange={(e) => setPartId(e.target.value)} className={inputCls}>
          {parts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="in-qty" className={labelCls}>Jumlah</label>
        <input id="in-qty" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^0-9]/g, ""))} className={inputCls} />
      </div>
      <div>
        <label htmlFor="in-reason" className={labelCls}>Alasan / sumber</label>
        <input id="in-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="Contoh: pembelian dari supplier" className={inputCls} />
      </div>
      <button type="submit" disabled={pending || Number(qty) < 1 || reason.trim().length < 3} className={btnPrimary}>
        {pending ? "Menyimpan…" : "Catat masuk"}
      </button>
      {error ? <div className="md:col-span-4"><Notice tone="error">{error}</Notice></div> : null}
      {ok ? <div className="md:col-span-4"><Notice tone="ok">{ok}</Notice></div> : null}
    </form>
  );
}
