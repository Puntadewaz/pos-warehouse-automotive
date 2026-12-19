"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/api-client";
import { LogoutIcon } from "@/components/icons";

/**
 * Keluar: selebar sidebar, tanpa border, paling bawah (keputusan founder).
 * Di md+ tombol melebar sampai tepi sidebar lewat margin negatif, sama dengan padding header.
 */
export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      className="inline-flex min-h-13 w-full items-center gap-3 whitespace-nowrap px-4 text-sm font-medium text-fg-2 transition-colors duration-150 ease-soft hover:bg-raised hover:text-accent disabled:cursor-not-allowed disabled:opacity-50 md:-mx-3 md:-mb-5 md:w-[calc(100%+1.5rem)] md:px-6"
      onClick={async () => {
        setPending(true);
        await apiPost("/api/auth/logout", {});
        router.replace("/login");
        router.refresh();
      }}
    >
      <LogoutIcon className="size-[18px] shrink-0" />
      Keluar
    </button>
  );
}
