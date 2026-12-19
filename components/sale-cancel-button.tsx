"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/api-client";
import { btnGhost, Notice } from "@/components/ui";

/** Pembatalan dua langkah: tombol lalu konfirmasi. Efek stok dan aturan ada di server. */
export function SaleCancelButton({ saleId, number }: { saleId: string; number: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setPending(true);
    setError(null);
    const res = await apiPost(`/api/sales/${saleId}/cancel`, {});
    setPending(false);
    if (res.ok) {
      setConfirming(false);
      router.refresh();
      return;
    }
    setError(res.message);
  }

  if (!confirming) {
    return (
      <button type="button" onClick={() => setConfirming(true)} className={btnGhost}>
        Batalkan
      </button>
    );
  }

  return (
    <div className="space-y-2 text-left">
      <p className="text-xs text-fg-2">Batalkan nota {number}? Stok akan dikembalikan.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={() => void cancel()} className={btnGhost}>
          {pending ? "Membatalkan…" : "Ya, batalkan"}
        </button>
        <button type="button" disabled={pending} onClick={() => setConfirming(false)} className={btnGhost}>
          Tidak
        </button>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </div>
  );
}
