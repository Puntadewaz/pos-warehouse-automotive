import { db } from "@/lib/db";
import { listStockMovements } from "@/services/opname";
import { StockInForm } from "@/components/stock-in-form";
import { Card, Empty, PageHeader, tableCls, tdCls, thCls } from "@/components/ui";

const TYPE_TEXT: Record<string, string> = { IN: "Masuk", SALE: "Jual", ADJUSTMENT: "Penyesuaian" };

export default async function MovementsPage() {
  const [movements, parts] = await Promise.all([
    listStockMovements({ limit: 150 }),
    db.part.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return (
    <>
      <PageHeader title="Riwayat stok" description="Setiap perubahan stok tercatat beserta alasannya. Stok saat ini dihitung dari riwayat ini." />
      <Card className="mb-6">
        <h2 className="mb-3 text-sm font-semibold">Catat barang masuk</h2>
        <StockInForm parts={parts} />
      </Card>
      {movements.length === 0 ? (
        <Empty text="Belum ada riwayat stok." />
      ) : (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className={tableCls}>
            <thead>
              <tr>
                <th className={thCls}>Waktu</th>
                <th className={thCls}>Jenis</th>
                <th className={thCls}>Part</th>
                <th className={`${thCls} text-right`}>Qty</th>
                <th className={thCls}>Alasan</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className={`${tdCls} text-xs text-muted`}>{m.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "short" })}</td>
                  <td className={tdCls}>{TYPE_TEXT[m.type]}</td>
                  <td className={tdCls}>{m.part.name} <span className="font-mono text-xs text-muted">{m.part.rack}</span></td>
                  <td className={`${tdCls} text-right tabular-nums ${m.qty < 0 ? "text-danger" : "text-ok"}`}>{m.qty > 0 ? "+" : ""}{m.qty}</td>
                  <td className={`${tdCls} text-muted`}>{m.reason ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
