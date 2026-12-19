import { PartSearchTable } from "@/components/part-search-table";
import { AiSearch } from "@/components/ai-search";
import { listVehicleModels, searchParts } from "@/services/catalog";
import { CATEGORY_LABEL, Card, PageHeader, inputCls, labelCls } from "@/components/ui";
import { partsQuerySchema } from "@/lib/schemas";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function PartsPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const parsed = partsQuerySchema.safeParse({
    q: first(raw.q) || undefined,
    brand: first(raw.brand) || undefined,
    model: first(raw.model) || undefined,
    year: first(raw.year) || undefined,
    category: first(raw.category) || undefined,
  });
  const query = parsed.success ? parsed.data : {};
  const [result, vehicles] = await Promise.all([searchParts({ ...query, limit: 50 }), listVehicleModels()]);
  const brands = [...new Set(vehicles.map((v) => v.brand))];

  return (
    <>
      <PageHeader title="Cari Part" description="Cari lewat nama, nomor part (asli atau aftermarket), atau mobilnya." />

      <Card className="mb-6">
        <h2 className="mb-3 text-sm font-semibold">Cari dengan bahasa biasa</h2>
        <AiSearch />
      </Card>

      <form method="get" className="mb-4 grid gap-3 md:grid-cols-[2fr_1fr_1fr_120px_1fr_auto] md:items-end" role="search">
        <div>
          <label htmlFor="q" className={labelCls}>Nama atau nomor part</label>
          <input id="q" name="q" defaultValue={query.q ?? ""} className={inputCls} />
        </div>
        <div>
          <label htmlFor="brand" className={labelCls}>Merk</label>
          <select id="brand" name="brand" defaultValue={query.brand ?? ""} className={inputCls}>
            <option value="">Semua</option>
            {brands.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="model" className={labelCls}>Model</label>
          <input id="model" name="model" defaultValue={query.model ?? ""} placeholder="Avanza" className={inputCls} />
        </div>
        <div>
          <label htmlFor="year" className={labelCls}>Tahun</label>
          <input id="year" name="year" inputMode="numeric" defaultValue={query.year ?? ""} placeholder="2015" className={inputCls} />
        </div>
        <div>
          <label htmlFor="category" className={labelCls}>Kategori</label>
          <select id="category" name="category" defaultValue={query.category ?? ""} className={inputCls}>
            <option value="">Semua</option>
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <button type="submit" className="min-h-11 rounded-lg border border-line px-4 text-sm font-medium hover:border-muted">Cari</button>
      </form>

      <p className="mb-3 text-xs text-muted">{result.total} part ditemukan{result.total > result.items.length ? `, menampilkan ${result.items.length}` : ""}</p>
      <PartSearchTable items={result.items} />
    </>
  );
}
