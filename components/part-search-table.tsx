import { CATEGORY_LABEL, tableCls, tdCls, thCls, Empty, StatusText } from "@/components/ui";
import { AlertIcon, BanIcon } from "@/components/icons";
import { formatRupiah } from "@/lib/money";

type Item = {
  id: string;
  name: string;
  category: string;
  oemNumber: string;
  aftermarketNumber: string | null;
  rack: string;
  stock: number;
  minStock: number;
  prices: { retail: number; workshop: number; wholesale: number };
  fitments: { brand: string; model: string; yearFrom: number; yearTo: number }[];
};

export function PartSearchTable({ items }: { items: Item[] }) {
  if (items.length === 0) return <Empty text="Tidak ada part yang cocok. Coba kata kunci lain." />;
  return (
    <div className="overflow-x-auto rounded-card border border-line">
      <table className={tableCls}>
        <thead>
          <tr>
            <th className={thCls}>Part</th>
            <th className={thCls}>No. part</th>
            <th className={thCls}>Mobil cocok</th>
            <th className={thCls}>Rak</th>
            <th className={`${thCls} text-right`}>Stok</th>
            <th className={`${thCls} text-right`}>Eceran</th>
            <th className={`${thCls} text-right`}>Bengkel</th>
            <th className={`${thCls} text-right`}>Grosir</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const low = item.stock <= item.minStock;
            const out = item.stock === 0;
            return (
              <tr key={item.id}>
                <td className={tdCls}>
                  <p>{item.name}</p>
                  <p className="text-xs text-muted">{CATEGORY_LABEL[item.category]}</p>
                </td>
                <td className={`${tdCls} font-mono text-xs`}>
                  <p>{item.oemNumber}</p>
                  {item.aftermarketNumber ? <p className="text-muted">{item.aftermarketNumber}</p> : null}
                </td>
                <td className={`${tdCls} text-xs text-muted`}>
                  {item.fitments.slice(0, 3).map((f) => `${f.brand} ${f.model} ${f.yearFrom}–${f.yearTo}`).join(" · ")}
                  {item.fitments.length > 3 ? ` +${item.fitments.length - 3}` : ""}
                </td>
                <td className={`${tdCls} font-mono text-xs`}>{item.rack}</td>
                <td className={`${tdCls} text-right`}>
                  <p className="tabular-nums">{item.stock}</p>
                  {low ? (
                    <div className="mt-0.5 flex justify-end">
                      <StatusText tone={out ? "danger" : "warn"} icon={out ? BanIcon : AlertIcon}>
                        {out ? "Habis" : "Hampir habis"}
                      </StatusText>
                    </div>
                  ) : null}
                </td>
                <td className={`${tdCls} text-right tabular-nums`}>{formatRupiah(item.prices.retail)}</td>
                <td className={`${tdCls} text-right tabular-nums`}>{formatRupiah(item.prices.workshop)}</td>
                <td className={`${tdCls} text-right tabular-nums`}>{formatRupiah(item.prices.wholesale)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
