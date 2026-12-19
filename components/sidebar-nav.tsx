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

/**
 * Item aktif: latar amber tipis, teks amber, dan bilah amber di tepi kiri.
 * Hover juga amber. Ikon dan teks selalu tampil bersama (tidak hanya ikon).
 */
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
                ? "bg-accent-soft text-accent before:absolute before:top-2 before:bottom-2 before:-left-3 before:w-1 before:rounded-r before:bg-accent before:content-['']"
                : "text-fg-2 hover:bg-raised hover:text-accent"
            }`}
          >
            <Icon className="size-[18px] shrink-0" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
