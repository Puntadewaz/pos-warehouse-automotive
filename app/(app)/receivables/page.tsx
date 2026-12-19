import Link from "next/link";
import { dueSoonTotals, receivablesByCustomer, receivableTotals } from "@/services/receivables";
import { formatRupiah } from "@/lib/money";
import { Empty, Kpi, PageHeader, StatusText, tableCls, tableWrapCls, tdCls, thCls } from "@/components/ui";
import { DunningPanel } from "@/components/ai-demo-panels";

export default async function ReceivablesPage() {
  const [rows, totals, dueSoon] = await Promise.all([receivablesByCustomer(), receivableTotals(), dueSoonTotals(14)]);
  return (
    <>
      <PageHeader title="Piutang" description="Saldo per bengkel dan grosir, dengan nota yang lewat jatuh tempo." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Kpi label="Total piutang" value={formatRupiah(totals.totalOutstanding)} hint={`${totals.openInvoices} nota terbuka`} />
        <Kpi
          label="Jatuh tempo dalam 14 hari"
          value={formatRupiah(dueSoon.totalDueSoon)}
          hint={dueSoon.customersDueSoon > 0 ? `${dueSoon.customersDueSoon} bengkel perlu ditagih` : "Tidak ada yang jatuh tempo"}
          tone={dueSoon.customersDueSoon > 0 ? "warn" : "default"}
        />
        <Kpi label="Pelanggan berpiutang" value={String(rows.length)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start">
        <div className="min-w-0">
          {rows.length === 0 ? (
            <Empty text="Tidak ada piutang." />
          ) : (
            <div className={tableWrapCls}>
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th className={thCls}>Pelanggan</th>
                    <th className={`${thCls} text-right`}>Saldo</th>
                    <th className={`${thCls} text-right`}>Lewat tempo</th>
                    <th className={`${thCls} text-right`}>Nota terbuka</th>
                    <th className={thCls}>Jatuh tempo tertua</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.customerId}>
                      <td className={tdCls}>
                        <Link href={`/receivables/${r.customerId}`} className="underline decoration-line underline-offset-4 hover:text-accent">{r.customerName}</Link>
                      </td>
                      <td className={`${tdCls} text-right tabular-nums`}>{formatRupiah(r.outstanding)}</td>
                      <td className={`${tdCls} text-right`}>
                        <p className={`tabular-nums ${r.overdue > 0 ? "text-danger" : "text-muted"}`}>{formatRupiah(r.overdue)}</p>
                        {r.overdue > 0 ? (
                          <div className="mt-0.5 flex justify-end">
                            <StatusText tone="danger">Lewat tempo</StatusText>
                          </div>
                        ) : null}
                      </td>
                      <td className={`${tdCls} text-right tabular-nums`}>{r.openInvoices}</td>
                      <td className={`${tdCls} text-xs`}>{r.oldestDueDate ?? "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <aside className="min-w-0 lg:sticky lg:top-6">
          <DunningPanel />
        </aside>
      </div>
    </>
  );
}
