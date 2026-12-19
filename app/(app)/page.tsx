import Link from "next/link";
import { formatRupiah } from "@/lib/money";
import { getDashboard, reorderQty } from "@/services/dashboard";
import { Card, DemoTag, Empty, PageHeader, Stat } from "@/components/ui";
import { ReorderSuggestions } from "@/components/reorder-suggestions";

export default async function DashboardPage() {
  const data = await getDashboard();
  const reorderItems = data.lowStock.map((p) => ({
    id: p.id,
    name: p.name,
    rack: p.rack,
    stock: p.stock,
    minStock: p.minStock,
    qty: reorderQty(p.stock, p.minStock),
  }));
  return (
    <>
      <PageHeader title="Dashboard" description="Kondisi toko hari ini" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Penjualan hari ini" value={formatRupiah(data.salesToday.total)} hint={`${data.salesToday.count} nota`} />
        <Stat label="Stok hampir habis" value={String(data.lowStockCount)} hint="di bawah stok minimum" tone={data.lowStockCount > 0 ? "warn" : undefined} />
        <Stat label="Total piutang" value={formatRupiah(data.receivables.totalOutstanding)} hint={`${data.receivables.openInvoices} nota tempo terbuka`} />
        <Stat label="Piutang lewat jatuh tempo" value={formatRupiah(data.receivables.totalOverdue)} tone={data.receivables.totalOverdue > 0 ? "danger" : undefined} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">Stok hampir habis</h2>
              <DemoTag />
              {reorderItems.length > 0 ? <ReorderSuggestions items={reorderItems} /> : null}
            </div>
            <Link href="/stock/opname" className="text-xs text-accent underline">Opname</Link>
          </div>
          {data.lowStock.length === 0 ? (
            <Empty text="Semua stok di atas minimum." />
          ) : (
            <ul className="divide-y divide-line">
              {data.lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span>{p.name} <span className="font-mono text-xs text-muted">{p.rack}</span></span>
                  <span className="tabular-nums text-warn">{p.stock} / min {p.minStock}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Piutang bengkel &amp; grosir</h2>
            <Link href="/receivables" className="text-xs text-accent underline">Lihat semua</Link>
          </div>
          <p className="text-sm text-muted">Buka halaman Piutang untuk saldo per pelanggan, nota yang lewat jatuh tempo, dan pembayaran sebagian.</p>
        </Card>
      </div>
    </>
  );
}
