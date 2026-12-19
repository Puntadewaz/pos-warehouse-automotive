import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";
import { SidebarNav } from "@/components/sidebar-nav";
import { CarIcon } from "@/components/icons";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[248px_minmax(0,1fr)]">
      <header className="border-b border-line bg-surface md:sticky md:top-0 md:h-dvh md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-4 md:flex md:h-full md:flex-col md:items-stretch md:gap-6 md:px-3 md:py-5">
          <div className="flex items-center gap-3 md:px-2">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-control bg-accent text-on-accent">
              <CarIcon className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-[17px] font-bold uppercase leading-none tracking-[0.04em] text-fg">Gudang Part</p>
              <p className="mt-1 truncate text-xs text-muted">Sparepart mobil</p>
            </div>
          </div>
          <SidebarNav />
          <div className="flex flex-col md:mt-auto">
            <p className="hidden truncate px-2 pb-3 text-xs text-muted md:block">{user.name}</p>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="min-w-0 px-4 py-6 md:px-10 md:py-6">{children}</main>
    </div>
  );
}
