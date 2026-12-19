import Link from "next/link";
import { formatRupiah } from "@/lib/money";
import { formatDateIdShort, todayWibDate } from "@/lib/time";
import { getDashboard, reorderQty } from "@/services/dashboard";
import { listRecentSales } from "@/services/sales";
import { Card, CardHeader, Empty, Kpi, PageHeader, ShelfCode, StatusText, TYPE_LABEL, btnPrimary, tableCls, tableWrapCls, tdCls, thCls } from "@/components/ui";
import { ReorderSuggestions } from "@/components/reorder-suggestions";
import { PlusIcon } from "@/components/icons";

type SaleStatus = { tone: "ok" | "info" | "warn" | "danger"; label: string };

/** Status nota untuk tampilan. Hanya membaca data; tidak mengubah aturan pembayaran. */
function saleStatus(sale: { paymentTerm: string; dueDate: Date | null; total: number }, paid: number): SaleStatus {
  if (paid >= sale.total) return { tone: "ok", label: "Lunas" };
  if (sale.paymentTerm === "CREDIT" && sale.dueDate) {
    if (sale.dueDate < todayWibDate()) return { tone: "danger", label: `Lewat jatuh tempo ${formatDateIdShort(sale.dueDate)}` };
    return { tone: "info", label: `Jatuh tempo ${formatDateIdShort(sale.dueDate)}` };
  }
  return { tone: "warn", label: "Belum lunas" };
}

export default async function DashboardPage() {
  const [data, recentSales] = await Promise.all([getDashboard(), listRecentSales(5)]);
  const { totalOutstanding, totalOverdue } = data.receivables;
  // Bar hanya untuk rasio nyata dari data. Target penjualan harian belum ada di data, jadi kartu itu tanpa bar.
  const overdueShare = totalOutstanding > 0 ? (totalOverdue / totalOutstanding) * 100 : 0;
  const reorderItems = data.lowStock.map((p) => ({
    id: p.id,
    name: p.name,
    rack: p.rack,
    stock: p.stock,
    minStock: p.minStock,
    qty: reorderQty(p.stock, p.minStock),
  }));
  const today = formatDateIdShort(todayWibDate());

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`${today} · Kondisi toko hari ini`}
        action={
          <Link href="/sales/new" className={btnPrimary}>
            <PlusIcon className="size-4" />
            Penjualan baru
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Penjualan hari ini" value={formatRupiah(data.salesToday.total)} hint={`${data.salesToday.count} nota`} />
        {/* Sengaja tanpa bar: jumlah part di bawah minimum bukan progres, bar akan menyesatkan. */}
        <Kpi
          label="Stok hampir habis"
          value={`${data.lowStockCount} part`}
          hint="di bawah stok minimum"
          tone={data.lowStockCount > 0 ? "warn" : "default"}
        />
        <Kpi label="Total piutang" value={formatRupiah(totalOutstanding)} hint={`${data.receivables.openInvoices} nota tempo terbuka`} />
        <Kpi
          label="Lewat jatuh tempo"
          value={formatRupiah(totalOverdue)}
          hint={`${Math.round(overdueShare)}% dari total piutang`}
          tone={totalOverdue > 0 ? "danger" : "default"}
          progress={overdueShare}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <Card flush>
          <CardHeader
            id="stok-hampir-habis"
            title="Stok hampir habis"
            meta={`${data.lowStockCount} part`}
          />
          {data.lowStock.length === 0 ? (
            <Empty text="Semua stok di atas minimum." />
          ) : (
            <ul aria-labelledby="stok-hampir-habis" className="divide-y divide-line">
              {data.lowStock.map((p) => {
                const out = p.stock === 0;
                return (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-fg">{p.name}</p>
                      <div className="mt-1">
                        <ShelfCode code={p.rack} />
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <p className="text-sm tabular-nums text-fg">
                        <span className="text-base font-bold">{p.stock}</span>
                        <span className="text-muted"> / min {p.minStock}</span>
                      </p>
                      <StatusText tone={out ? "danger" : "warn"}>{out ? "Habis" : "Hampir habis"}</StatusText>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {reorderItems.length > 0 ? <ReorderSuggestions items={reorderItems} /> : null}
        </Card>

        <Card flush>
          <CardHeader
            id="penjualan-terbaru"
            title="Penjualan terbaru"
            action={
              <Link href="/sales" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent hover:underline underline-offset-4">
                Lihat semua
              </Link>
            }
          />
          {recentSales.length === 0 ? (
            <Empty text="Belum ada nota." />
          ) : (
            <div className={`${tableWrapCls} rounded-none border-0`}>
              <table aria-labelledby="penjualan-terbaru" className={tableCls}>
                <thead>
                  <tr>
                    <th className={thCls}>Nota</th>
                    <th className={thCls}>Pelanggan</th>
                    <th className={`${thCls} text-right`}>Total</th>
                    <th className={thCls}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSales.map((sale) => {
                    const paid = sale.payments.reduce((sum, p) => sum + p.amount, 0);
                    const status = saleStatus(sale, paid);
                    return (
                      <tr key={sale.id}>
                        <td className={`${tdCls} font-mono text-xs text-fg-2`}>{sale.number}</td>
                        <td className={tdCls}>
                          <p className="font-semibold text-fg">{sale.customer.name}</p>
                          <p className="text-xs text-muted">
                            {sale.createdAt.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" })} · {sale.paymentTerm === "CASH" ? "Tunai" : "Tempo"} · {TYPE_LABEL[sale.customerType]}
                          </p>
                        </td>
                        <td className={`${tdCls} text-right tabular-nums`}>{formatRupiah(sale.total)}</td>
                        <td className={tdCls}>
                          <StatusText tone={status.tone}>{status.label}</StatusText>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
