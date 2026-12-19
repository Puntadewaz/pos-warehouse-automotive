"use client";

import { useId, useState } from "react";

/**
 * Tooltip saran pesan ulang untuk satu baris stok. Muncul saat hover, fokus keyboard, atau diklik.
 * Tutup dengan Escape, saat kursor keluar, atau saat fokus pindah ke luar.
 */
export function ReorderTooltip({ qty }: { qty: number }) {
  const [open, setOpen] = useState(false);
  const tipId = useId();

  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        aria-describedby={tipId}
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-3 text-xs font-medium text-text transition-colors hover:border-muted"
      >
        Lihat saran
      </button>
      <span
        id={tipId}
        role="tooltip"
        hidden={!open}
        className="absolute right-0 bottom-full z-10 mb-2 w-max whitespace-nowrap rounded-lg border border-line bg-panel px-3 py-2 text-left text-xs text-text shadow-lg"
      >
        Saran pesan {qty} pcs (2 × minimum − stok)
      </span>
    </span>
  );
}
