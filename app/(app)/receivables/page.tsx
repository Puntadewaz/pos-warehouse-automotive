import Link from "next/link";
import { receivablesByCustomer, receivableTotals } from "@/services/receivables";
import { formatRupiah } from "@/lib/money";
import { Empty, Kpi, PageHeader, StatusText, tableCls, tdCls, thCls } from "@/components/ui";
import { DunningPanel } from "@/components/ai-demo-panels";

export default async function ReceivablesPage() {
  const [rows, totals] = await Promise.all([receivablesByCustomer(), receivableTotals()]);
  const overdueShare = totals.totalOutstanding > 0 ? (totals.totalOverdue / totals.totalOutstanding) * 100 : 0;
  return (
    <>
      <PageHeader title="Piutang" description="Saldo per bengkel dan grosir, dengan nota yang lewat jatuh tempo." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Kpi label="Total piutang" value={formatRupiah(totals.totalOutstanding)} hint={`${totals.openInvoices} nota terbuka`} />
        <Kpi
          label="Lewat jatuh tempo"
          value={formatRupiah(totals.totalOverdue)}
          hint={`${Math.round(overdueShare)}% dari total piutang`}
          tone={totals.totalOverdue > 0 ? "danger" : "default"}
          progress={overdueShare}
        />
        <Kpi label="Pelanggan berpiutang" value={String(rows.length)} />
      </div>
      <div className="mb-6">
        <DunningPanel />
      </div>
      {rows.length === 0 ? (
        <Empty text="Tidak ada piutang." />
      ) : (
        <div className="overflow-x-auto rounded-card border border-line">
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
    </>
  );
}
