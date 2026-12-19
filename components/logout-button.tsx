"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/api-client";
import { LogoutIcon } from "@/components/icons";
import { navItemCls } from "@/components/ui";

/** Gaya disamakan dengan item menu sidebar; lebar ditentukan wrapper pemanggil (w-full). */
export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      className={`${navItemCls} w-full text-muted hover:bg-accent/10 hover:text-accent`}
      onClick={async () => {
        setPending(true);
        await apiPost("/api/auth/logout", {});
        router.replace("/login");
        router.refresh();
      }}
    >
      <LogoutIcon className="size-4 shrink-0" />
      Keluar
    </button>
  );
}
