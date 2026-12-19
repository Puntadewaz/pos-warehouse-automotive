"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiPost } from "@/lib/api-client";
import { btnGhost } from "@/components/ui";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      className={`${btnGhost} min-h-9 px-3 text-xs`}
      onClick={async () => {
        setPending(true);
        await apiPost("/api/auth/logout", {});
        router.replace("/login");
        router.refresh();
      }}
    >
      Keluar
    </button>
  );
}
