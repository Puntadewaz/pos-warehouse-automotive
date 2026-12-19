import Link from "next/link";
import { receivablesByCustomer, receivableTotals } from "@/services/receivables";
import { formatRupiah } from "@/lib/money";
import { Empty, PageHeader, Stat, tableCls, tdCls, thCls } from "@/components/ui";
import { DunningPanel } from "@/components/ai-demo-panels";

export default async function ReceivablesPage() {
  const [rows, totals] = await Promise.all([receivablesByCustomer(), receivableTotals()]);
  return (
    <>
      <PageHeader title="Piutang" description="Saldo per bengkel dan grosir, dengan nota yang lewat jatuh tempo." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Total piutang" value={formatRupiah(totals.totalOutstanding)} hint={`${totals.openInvoices} nota terbuka`} />
        <Stat label="Lewat jatuh tempo" value={formatRupiah(totals.totalOverdue)} tone={totals.totalOverdue > 0 ? "danger" : undefined} />
        <Stat label="Pelanggan berpiutang" value={String(rows.length)} />
      </div>
      <div className="mb-6">
        <DunningPanel />
      </div>
      {rows.length === 0 ? (
        <Empty text="Tidak ada piutang." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line">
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
                  <td className={`${tdCls} text-right tabular-nums ${r.overdue > 0 ? "text-danger" : "text-muted"}`}>{formatRupiah(r.overdue)}</td>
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
