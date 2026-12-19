import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LogoutButton } from "@/components/logout-button";

const NAV = [
  { href: "/", label: "Dashboard" },
  { href: "/parts", label: "Cari Part" },
  { href: "/sales", label: "Penjualan" },
  { href: "/receivables", label: "Piutang" },
  { href: "/stock/opname", label: "Stok Opname" },
  { href: "/stock/movements", label: "Riwayat Stok" },
  { href: "/paket-pintar", label: "Paket Pintar" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[220px_1fr]">
      <header className="border-b border-line bg-panel md:min-h-dvh md:border-b-0 md:border-r">
        <div className="flex items-center justify-between gap-3 px-4 py-4 md:flex-col md:items-stretch md:gap-6 md:px-5 md:py-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Gudang</p>
            <p className="text-sm text-muted">{user.name}</p>
          </div>
          <nav aria-label="Menu utama" className="flex gap-1 overflow-x-auto md:flex-col">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="whitespace-nowrap rounded-lg px-3 py-2 text-sm text-muted transition-colors hover:bg-ink hover:text-text"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="md:mt-auto">
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl p-4 md:p-8">{children}</main>
    </div>
  );
}
