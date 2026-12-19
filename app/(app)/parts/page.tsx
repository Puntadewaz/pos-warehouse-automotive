import Link from "next/link";
import { PartSearchTable } from "@/components/part-search-table";
import { AiSearchDisclosure } from "@/components/ai-search";
import { listVehicleModels, searchParts } from "@/services/catalog";
import { CATEGORY_LABEL, PageHeader, btnPrimary, btnSecondary, inputCls, labelCls } from "@/components/ui";
import { CartIcon, SearchIcon } from "@/components/icons";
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
    habis: first(raw.habis) || undefined,
  });
  const query = parsed.success ? parsed.data : {};
  const outOfStock = parsed.success && parsed.data.habis === "1";
  const [result, vehicles] = await Promise.all([searchParts({ ...query, limit: 50, outOfStock }), listVehicleModels()]);
  const brands = [...new Set(vehicles.map((v) => v.brand))];

  const models = vehicles.map((v) => v.model);
  const chipHref = ({ model, habis }: { model?: string; habis?: boolean }) => {
    const params = new URLSearchParams();
    if (query.q) params.set("q", query.q);
    if (model) params.set("model", model);
    if (habis) params.set("habis", "1");
    const qs = params.toString();
    return qs ? `/parts?${qs}` : "/parts";
  };
  const chipClass = (active: boolean) =>
    `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${
      active ? "border-accent bg-accent-soft text-accent" : "border-control text-fg-2 hover:border-accent hover:text-fg"
    }`;

  return (
    <>
      <PageHeader
        title="Cari Part"
        description="Cari lewat nama part, nomor part (asli atau aftermarket), atau mobilnya."
        action={
          <Link href="/sales/new" className={btnSecondary}>
            <CartIcon className="size-4" />
            Buka penjualan
          </Link>
        }
      />

      <form method="get" className="mb-4" role="search">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <label htmlFor="q" className="sr-only">Nama atau nomor part</label>
            <SearchIcon aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <input
              id="q"
              name="q"
              defaultValue={query.q ?? ""}
              placeholder="Cari nama part, nomor part, atau mobil"
              className={`${inputCls} h-12 pl-10 text-base`}
            />
          </div>
          <button type="submit" className={`${btnPrimary} h-12`}>Cari</button>
        </div>

        <details className="mt-3 rounded-control border border-line bg-surface p-4" open={Boolean(query.brand || query.year || query.category)}>
          <summary className="min-h-11 cursor-pointer text-sm font-semibold text-fg-2">Filter lanjutan</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
          </div>
        </details>
      </form>

      <nav aria-label="Filter mobil" className="mb-6 flex flex-wrap gap-2">
        {[{ key: "", label: "Semua mobil" }, ...[...new Set(models)].map((m) => ({ key: m, label: m }))].map((chip) => {
          const active = (query.model ?? "") === chip.key && !outOfStock;
          return (
            <Link
              key={chip.key || "all"}
              href={chipHref({ model: chip.key || undefined, habis: outOfStock })}
              aria-current={active ? "true" : undefined}
              className={chipClass(active)}
            >
              {chip.label}
            </Link>
          );
        })}
        <Link
          href={chipHref({ model: query.model, habis: !outOfStock })}
          aria-current={outOfStock ? "true" : undefined}
          className={chipClass(outOfStock)}
        >
          Stok habis saja
        </Link>
      </nav>

      <div className="mb-6">
        <AiSearchDisclosure />
      </div>
      <p className="mb-3 text-meta text-muted">{result.total} part ditemukan{result.total > result.items.length ? `, menampilkan ${result.items.length}` : ""}</p>
      <PartSearchTable items={result.items} />
    </>
  );
}
