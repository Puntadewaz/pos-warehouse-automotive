"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CartIcon,
  ClipboardIcon,
  DashboardIcon,
  HistoryIcon,
  type IconComponent,
  SearchIcon,
  WalletIcon,
} from "@/components/icons";
import { navItemCls } from "@/components/ui";

const NAV: { href: string; label: string; Icon: IconComponent }[] = [
  { href: "/", label: "Dashboard", Icon: DashboardIcon },
  { href: "/parts", label: "Cari Part", Icon: SearchIcon },
  { href: "/sales", label: "Penjualan", Icon: CartIcon },
  { href: "/receivables", label: "Piutang", Icon: WalletIcon },
  { href: "/stock/opname", label: "Stok Opname", Icon: ClipboardIcon },
  { href: "/stock/movements", label: "Riwayat Stok", Icon: HistoryIcon },
];

/** "/" hanya cocok persis; menu lain cocok untuk path persis atau turunannya (mis. /sales/new). */
function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu utama" className="flex gap-1 overflow-x-auto md:flex-col">
      {NAV.map(({ href, label, Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`${navItemCls} ${
              active
                ? "bg-accent/15 font-medium text-accent"
                : "text-muted hover:bg-accent/10 hover:text-accent"
            }`}
          >
            <Icon className="size-4 shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
