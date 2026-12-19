import { db } from "@/lib/db";
import { SaleForm } from "@/components/sale-form";
import { PageHeader } from "@/components/ui";

export default async function NewSalePage() {
  const customers = await db.customer.findMany({ orderBy: [{ type: "asc" }, { name: "asc" }], select: { id: true, name: true, type: true } });
  return (
    <>
      <PageHeader title="Nota baru" description="Harga mengikuti jenis pembeli. Stok berkurang otomatis saat disimpan." />
      <SaleForm customers={customers} />
    </>
  );
}
