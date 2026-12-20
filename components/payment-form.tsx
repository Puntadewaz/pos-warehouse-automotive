"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost, formatIdr, newIdempotencyKey } from "@/lib/api-client";
import { btnPrimary, inputCls, labelCls, Notice } from "@/components/ui";

/** Pembayaran sebagian atau lunas untuk satu nota tempo. */
export function PaymentForm({ invoiceId, outstanding }: { invoiceId: string; outstanding: number }) {
  const router = useRouter();
  const [idempotencyKey, setIdempotencyKey] = useState(() => newIdempotencyKey());
  const [amount, setAmount] = useState(String(outstanding));
  const [method, setMethod] = useState<"CASH" | "TRANSFER" | "QRIS">("TRANSFER");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setOk(null);
    const res = await apiPost("/api/payments", { idempotencyKey, invoiceId, amount: Number(amount), method, note: null });
    setPending(false);
    if (res.ok) {
      setOk("Pembayaran dicatat.");
      setIdempotencyKey(newIdempotencyKey());
      router.refresh();
    } else {
      setError(res.message);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" noValidate>
      <div>
        <label htmlFor={`amt-${invoiceId}`} className={labelCls}>Jumlah bayar (sisa {formatIdr(outstanding)})</label>
        <input id={`amt-${invoiceId}`} inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))} className={inputCls} />
      </div>
      <div>
        <label htmlFor={`m-${invoiceId}`} className={labelCls}>Cara bayar</label>
        <select id={`m-${invoiceId}`} value={method} onChange={(e) => setMethod(e.target.value as "CASH" | "TRANSFER" | "QRIS")} className={inputCls}>
          <option value="TRANSFER">Transfer</option>
          <option value="CASH">Tunai</option>
          <option value="QRIS">QRIS</option>
        </select>
      </div>
      <button type="submit" disabled={pending || Number(amount) <= 0} className={btnPrimary}>
        {pending ? "Menyimpan…" : "Catat bayar"}
      </button>
      {error ? <div className="sm:col-span-3"><Notice tone="error">{error}</Notice></div> : null}
      {ok ? <div className="sm:col-span-3"><Notice tone="ok">{ok}</Notice></div> : null}
    </form>
  );
}
