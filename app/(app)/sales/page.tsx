import Link from "next/link";
import { listRecentSales } from "@/services/sales";
import { formatRupiah } from "@/lib/money";
import { Empty, PageHeader, StatusText, TYPE_LABEL, btnPrimary, tableCls, tableWrapCls, tdCls, thCls } from "@/components/ui";
import { SaleCancelButton } from "@/components/sale-cancel-button";

export default async function SalesPage() {
  const sales = await listRecentSales(30);
  return (
    <>
      <PageHeader
        title="Penjualan"
        description="Nota terbaru"
        action={<Link href="/sales/new" className={btnPrimary}>Nota baru</Link>}
      />
      {sales.length === 0 ? (
        <Empty text="Belum ada nota." />
      ) : (
        <div className={tableWrapCls}>
          <table className={tableCls}>
            <thead>
              <tr>
                <th className={thCls}>No. nota</th>
                <th className={thCls}>Waktu</th>
                <th className={thCls}>Pembeli</th>
                <th className={thCls}>Bayar</th>
                <th className={thCls}>Jatuh tempo</th>
                <th className={`${thCls} text-right`}>Total</th>
                <th className={`${thCls} text-right`}>Dibayar</th>
                <th className={thCls}>Status</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => {
                const paid = s.payments.reduce((sum, p) => sum + p.amount, 0);
                return (
                  <tr key={s.id}>
                    <td className={`${tdCls} font-mono text-xs`}>{s.number}</td>
                    <td className={`${tdCls} text-xs text-muted`}>{s.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "short" })}</td>
                    <td className={tdCls}>{s.customer.name} <span className="text-xs text-muted">· {TYPE_LABEL[s.customerType]}</span></td>
                    <td className={tdCls}>{s.paymentTerm === "CASH" ? "Tunai" : "Tempo"}</td>
                    <td className={`${tdCls} text-xs`}>{s.dueDate ? s.dueDate.toISOString().slice(0, 10) : "–"}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{formatRupiah(s.total)}</td>
                    <td className={`${tdCls} text-right tabular-nums ${paid < s.total ? "text-warn" : ""}`}>{formatRupiah(paid)}</td>
                    <td className={tdCls}>
                      {s.cancelledAt ? (
                        <StatusText tone="danger">Dibatalkan</StatusText>
                      ) : (
                        <SaleCancelButton saleId={s.id} number={s.number} />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
