"use client";

import { useEffect, useId, useRef, useState } from "react";
import { SparkleIcon } from "@/components/icons";
import { DemoTag } from "@/components/ui";

export type ReorderSuggestion = {
  id: string;
  name: string;
  rack: string;
  stock: number;
  minStock: number;
  qty: number;
};

/**
 * Tombol tunggal di header section "Stok hampir habis". Klik membuka popover yang berisi semua saran
 * sekaligus. Popover ditutup dengan klik di luar, tombol Escape, atau klik tombolnya lagi.
 * Popover memakai posisi absolut sehingga tata letak dashboard tidak berubah saat terbuka.
 */
export function ReorderSuggestions({ items }: { items: ReorderSuggestion[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const titleId = useId();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-1 text-xs font-medium text-accent transition-colors hover:text-accent-strong hover:underline underline-offset-4"
      >
        <SparkleIcon className="size-3.5 shrink-0" />
        Lihat saran pesan ulang (AI)
      </button>

      {open ? (
        <div
          id={panelId}
          role="region"
          aria-labelledby={titleId}
          className="glass-popover absolute top-full left-0 z-20 mt-2 w-[min(24rem,calc(100vw-2rem))] rounded-card border border-white/15 p-4 text-left shadow-[0_12px_32px_#000a]"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={titleId} className="text-sm font-semibold">Saran pesan ulang</h3>
            <DemoTag />
          </div>
          <p className="mt-1 text-xs text-muted">Jumlah = 2 × minimum − stok sekarang.</p>
          <ul className="mt-3 max-h-80 divide-y divide-line overflow-y-auto pr-2">
            {items.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate">{item.name}</span>
                  <span className="font-mono text-xs text-muted">{item.rack}</span>
                  <span className="block text-xs text-muted tabular-nums">
                    Stok {item.stock} / min {item.minStock}
                  </span>
                </span>
                <span className="shrink-0 font-medium tabular-nums text-accent">pesan {item.qty} pcs</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
