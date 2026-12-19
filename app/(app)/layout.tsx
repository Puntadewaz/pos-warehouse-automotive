import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";
import { SidebarNav } from "@/components/sidebar-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[220px_1fr]">
      <header className="border-b border-line bg-panel md:sticky md:top-0 md:h-dvh md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-3 px-4 py-4 md:h-full md:flex-col md:items-stretch md:gap-6 md:px-5 md:py-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Gudang</p>
            <p className="text-sm text-muted">{user.name}</p>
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
