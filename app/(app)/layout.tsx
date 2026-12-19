import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";
import { SidebarNav } from "@/components/sidebar-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[248px_1fr]">
      <header className="border-b border-line bg-ink-2 md:sticky md:top-0 md:h-dvh md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-3 px-4 py-4 md:h-full md:flex-col md:items-stretch md:gap-6 md:px-3.5 md:py-5">
          <div className="flex items-center gap-2.5 md:px-2">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-control bg-metal text-on-accent shadow-[inset_0_1px_0_#fff6,0_2px_6px_#0008]">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <circle cx="12" cy="12" r="8" />
                <path d="M12 12l4-4M12 4v2M4 12h2" />
              </svg>
            </span>
            <div className="min-w-0">
              <p className="metal-text text-base font-bold tracking-wide">Gudang</p>
              <p className="truncate text-xs text-muted">{user.name}</p>
            </div>
          </div>
          <SidebarNav />
          <div className="md:mt-auto">
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl p-4 md:p-8">{children}</main>
    </div>
  );
}
