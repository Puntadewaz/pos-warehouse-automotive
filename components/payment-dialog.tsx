"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { apiPost, newIdempotencyKey } from "@/lib/api-client";
import { formatRupiah } from "@/lib/money";
import { formatDateIdShort } from "@/lib/time";
import { btnGhost, btnPrimary, inputCls, labelCls, Notice, segCls, segItemCls } from "@/components/ui";
import type { ReceivableAccount, ReceivableInvoice } from "@/services/receivables";

export type PaymentPreset = { customerId: string; token: number } | null;

/**
 * Modal "Catat pembayaran" (mockup 08). Memakai <dialog> native agar fokus terkunci dan Esc menutup.
 * Hanya memanggil POST /api/payments yang sudah ada; validasi sisa tagihan tetap di server.
 */
export function PaymentDialog({
  accounts,
  preset,
  onClose,
}: {
  accounts: ReceivableAccount[];
  preset: PaymentPreset;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (preset && !dialog.open) dialog.showModal();
    if (!preset && dialog.open) dialog.close();
  }, [preset]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="payment-dialog-title"
      className="m-auto w-[min(calc(100vw-2rem),440px)] rounded-card border border-line bg-surface p-0 text-fg shadow-2xl backdrop:bg-black/60"
    >
      {preset ? (
        <PaymentBody
          key={preset.token}
          accounts={accounts}
          initialCustomerId={preset.customerId}
          onDone={() => ref.current?.close()}
        />
      ) : null}
    </dialog>
  );
}

function PaymentBody({
  accounts,
  initialCustomerId,
  onDone,
}: {
  accounts: ReceivableAccount[];
  initialCustomerId: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const payable = accounts.filter((a) => a.outstanding > 0);
  const [idempotencyKey] = useState(() => newIdempotencyKey());
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const account = payable.find((a) => a.customerId === customerId) ?? payable[0];
  const [invoiceId, setInvoiceId] = useState(account?.openInvoices[0]?.id ?? "");
  const invoice: ReceivableInvoice | undefined =
    account?.openInvoices.find((i) => i.id === invoiceId) ?? account?.openInvoices[0];
  const [amount, setAmount] = useState(() => String(invoice?.outstanding ?? ""));
  const [method, setMethod] = useState<"CASH" | "TRANSFER">("TRANSFER");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!account || !invoice) {
    return (
      <div className="space-y-4 p-6">
        <h2 id="payment-dialog-title" className="text-lg font-semibold">Catat pembayaran</h2>
        <Notice tone="info">Tidak ada tagihan yang bisa dibayar.</Notice>
        <div className="flex justify-end">
          <button type="button" onClick={onDone} className={btnGhost}>Tutup</button>
        </div>
      </div>
    );
  }

  const amountNum = Number(amount);
  const amountError = !amount
    ? "Isi jumlah bayar."
    : amountNum <= 0
      ? "Jumlah harus lebih dari 0."
      : amountNum > invoice.outstanding
        ? `Melebihi sisa tagihan ${formatRupiah(invoice.outstanding)}.`
        : null;

  function pickCustomer(nextId: string) {
    const next = payable.find((a) => a.customerId === nextId);
    if (!next) return;
    setCustomerId(nextId);
    setInvoiceId(next.openInvoices[0]?.id ?? "");
    setAmount(String(next.openInvoices[0]?.outstanding ?? ""));
  }

  function pickInvoice(nextId: string) {
    const next = account!.openInvoices.find((i) => i.id === nextId);
    setInvoiceId(nextId);
    setAmount(String(next?.outstanding ?? ""));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (amountError) return;
    setPending(true);
    setError(null);
    const res = await apiPost("/api/payments", {
      idempotencyKey,
      invoiceId: invoice!.id,
      amount: amountNum,
      method,
      note: note.trim() || null,
    });
    setPending(false);
    if (res.ok) {
      router.refresh();
      onDone();
    } else {
      setError(res.message);
    }
  }

  const invoiceDue = (i: ReceivableInvoice) => (i.dueDate ? ` · jatuh tempo ${formatDateIdShort(new Date(`${i.dueDate}T00:00:00Z`))}` : "");

  return (
    <form onSubmit={submit} noValidate>
      <div className="space-y-5 px-6 pt-6 pb-5">
        <div>
          <h2 id="payment-dialog-title" className="text-lg font-semibold">Catat pembayaran</h2>
          <p className="mt-1 text-sm text-muted">
            {account.customerName} · sisa tagihan {formatRupiah(invoice.outstanding)} ({invoice.number})
          </p>
        </div>

        {payable.length > 1 ? (
          <div>
            <label htmlFor="pay-customer" className={labelCls}>Bengkel</label>
            <select id="pay-customer" value={account.customerId} onChange={(e) => pickCustomer(e.target.value)} className={inputCls}>
              {payable.map((a) => (
                <option key={a.customerId} value={a.customerId}>{a.customerName}</option>
              ))}
            </select>
          </div>
        ) : null}

        {account.openInvoices.length > 1 ? (
          <div>
            <label htmlFor="pay-invoice" className={labelCls}>Nota</label>
            <select id="pay-invoice" value={invoice.id} onChange={(e) => pickInvoice(e.target.value)} className={inputCls}>
              {account.openInvoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.number} · sisa {formatRupiah(i.outstanding)}{invoiceDue(i)}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <label htmlFor="pay-amount" className={labelCls}>Jumlah dibayar (Rp)</label>
          <input
            id="pay-amount"
            inputMode="numeric"
            value={amount ? Number(amount).toLocaleString("id-ID") : ""}
            aria-invalid={amountError ? true : undefined}
            aria-describedby="pay-amount-hint"
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))}
            className={`${inputCls} text-right tabular-nums`}
          />
          <p id="pay-amount-hint" className={`mt-1.5 text-xs ${amountError ? "text-danger" : "text-muted"}`}>
            {amountError ?? "Boleh dibayar sebagian. Sisanya tetap tercatat sebagai piutang."}
          </p>
        </div>

        <div>
          <span id="pay-method-label" className={labelCls}>Metode</span>
          <div role="group" aria-labelledby="pay-method-label" className={segCls}>
            {(["CASH", "TRANSFER"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={method === m}
                onClick={() => setMethod(m)}
                className={segItemCls(method === m)}
              >
                {m === "CASH" ? "Tunai" : "Transfer"}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="pay-note" className={labelCls}>Catatan (opsional)</label>
          <textarea
            id="pay-note"
            value={note}
            maxLength={200}
            rows={2}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: transfer BCA, bukti dikirim via WA"
            className={`${inputCls} h-auto py-2`}
          />
        </div>

        {error ? <Notice tone="error">{error}</Notice> : null}
      </div>

      <div className="flex justify-end gap-3 border-t border-line px-6 py-4">
        <button type="button" onClick={onDone} className={btnGhost}>Batal</button>
        <button type="submit" disabled={pending || Boolean(amountError)} className={btnPrimary}>
          {pending ? "Menyimpan…" : "Simpan pembayaran"}
        </button>
      </div>
    </form>
  );
}
