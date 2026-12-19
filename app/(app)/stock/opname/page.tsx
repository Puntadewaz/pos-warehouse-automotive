import { db } from "@/lib/db";
import { getDefaultWarehouseId, stockByPart } from "@/services/stock";
import { OpnameForm } from "@/components/opname-form";
import { PageHeader } from "@/components/ui";
import { listStockMovements } from "@/services/opname";
import { StockAlertPanel } from "@/components/ai-demo-panels";

export default async function OpnamePage() {
  const warehouseId = await getDefaultWarehouseId();
  const parts = await db.part.findMany({ orderBy: [{ rack: "asc" }, { name: "asc" }], select: { id: true, name: true, rack: true, costPrice: true } });
  const stock = await stockByPart(db, warehouseId);
  const rows = parts.map((p) => ({ id: p.id, name: p.name, rack: p.rack, systemQty: stock.get(p.id) ?? 0, unitCost: p.costPrice }));
  const recent = await listStockMovements({ limit: 20 });
  const adjustments = recent.filter((m) => m.type === "ADJUSTMENT");

  return (
    <>
      <PageHeader title="Stok opname" description="Isi hitungan fisik per rak. Selisih dinilai dalam rupiah dan wajib diberi alasan." />
      <OpnameForm rows={rows} />
      <div className="mt-10">
        <StockAlertPanel />
      </div>
      <section>
        <h2 className="mb-3 text-sm font-semibold">Selisih terakhir</h2>
        {adjustments.length === 0 ? (
          <p className="text-sm text-muted">Belum ada selisih tercatat.</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {adjustments.map((m) => (
              <li key={m.id} className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm">
                <span>{m.part.name} <span className="font-mono text-xs text-muted">{m.part.rack}</span> · <span className="text-muted">{m.reason}</span></span>
                <span className={`tabular-nums ${m.qty < 0 ? "text-danger" : "text-ok"}`}>{m.qty > 0 ? "+" : ""}{m.qty} · Rp{Math.abs(m.qty * m.unitCost).toLocaleString("id-ID")}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
