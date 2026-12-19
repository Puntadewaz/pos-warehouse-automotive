"use client";

import { useId, useState } from "react";
import { CheckIcon, CopyIcon, SparkleIcon } from "@/components/icons";
import { btnAi, btnSecondary, DemoTag } from "@/components/ui";

export type ReorderSuggestion = {
  id: string;
  name: string;
  rack: string;
  stock: number;
  minStock: number;
  qty: number;
};

/**
 * Satu tombol klik membuka SEMUA saran sekaligus, inline di bawah daftar (keputusan Dela, AFO-255).
 * Tidak memakai popover: tata letak kartu berubah saat terbuka, dan dapat dibaca lewat keyboard dan layar sentuh.
 */
export function ReorderSuggestions({ items }: { items: ReorderSuggestion[] }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelId = useId();

  const copyText = items.map((item) => `${item.name} (${item.rack}): ${item.qty} pcs`).join("\n");

  async function copyList() {
    try {
      await navigator.clipboard.writeText(copyText);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="border-t border-line">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className={btnAi}
        >
          <SparkleIcon className="size-4 shrink-0" />
          {open ? "Tutup saran pesan ulang" : "Lihat saran pesan ulang (AI)"}
        </button>
      </div>

      {open ? (
        <div id={panelId} className="border-t border-accent-line bg-accent-soft/40 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <DemoTag />
          </div>
          <h3 className="mt-3 text-[15px] font-semibold text-fg">Saran pesan ulang · {items.length} part</h3>
          <p className="mt-1 text-meta text-muted">Dihitung dari stok minimum: 2 × minimum − stok sekarang. Belum dikirim ke pemasok.</p>
          <ul className="mt-3 divide-y divide-line">
            {items.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate text-fg">{item.name}</span>
                  <span className="font-mono text-xs text-muted">{item.rack}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-fg">pesan {item.qty} pcs</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void copyList()} className={btnSecondary}>
              {copied ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
              {copied ? "Tersalin" : "Salin daftar"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="min-h-11 px-3 text-sm font-semibold text-fg-2 hover:text-fg">
              Tutup saran
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
