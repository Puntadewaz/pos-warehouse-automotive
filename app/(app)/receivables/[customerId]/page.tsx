import { notFound } from "next/navigation";
import { customerReceivableDetail } from "@/services/receivables";
import { formatRupiah } from "@/lib/money";
import { PaymentForm } from "@/components/payment-form";
import { Card, PageHeader, TYPE_LABEL } from "@/components/ui";
import { AppError } from "@/lib/api";

const PAYMENT_METHOD_LABEL: Record<"CASH" | "TRANSFER" | "QRIS", string> = {
  CASH: "tunai",
  TRANSFER: "transfer",
  QRIS: "QRIS",
};

export default async function CustomerReceivablePage({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;
  let detail;
  try {
    detail = await customerReceivableDetail(customerId);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const outstanding = detail.invoices.reduce((s, i) => s + i.outstanding, 0);
  return (
    <>
      <PageHeader
        title={detail.customer.name}
        description={`${TYPE_LABEL[detail.customer.type]} · saldo ${formatRupiah(outstanding)}`}
      />
      {detail.invoices.length === 0 ? (
        <p className="text-sm text-muted">Tidak ada nota tempo yang belum lunas.</p>
      ) : (
        <div className="space-y-4">
          {detail.invoices.map((inv) => (
            <Card key={inv.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-sm">{inv.number}</p>
                  <p className="text-xs text-muted">Jatuh tempo {inv.dueDate ?? "–"}{inv.overdue ? " · lewat tempo" : ""}</p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-xs text-muted">Sisa</p>
                  <p className={`text-lg font-semibold ${inv.overdue ? "text-danger" : ""}`}>{formatRupiah(inv.outstanding)}</p>
                  <p className="text-xs text-muted">dari {formatRupiah(inv.total)}</p>
                </div>
              </div>
              {inv.payments.length > 0 ? (
                <ul className="mt-3 space-y-1 text-xs text-muted">
                  {inv.payments.map((p) => (
                    <li key={p.id}>Dibayar {formatRupiah(p.amount)} · {PAYMENT_METHOD_LABEL[p.method]} · {new Date(p.paidAt).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })}</li>
                  ))}
                </ul>
              ) : null}
              <div className="mt-4 border-t border-line pt-4">
                <PaymentForm invoiceId={inv.id} outstanding={inv.outstanding} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
