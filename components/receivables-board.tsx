"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { DunningPanel } from "@/components/ai-demo-panels";
import { PaymentDialog, type PaymentPreset } from "@/components/payment-dialog";
import { btnPrimary, btnSecondary, Empty, inputCls, PageHeader, StatusText, tableCls, tableWrapCls, tdCls, thCls } from "@/components/ui";
import { formatRupiah } from "@/lib/money";
import { formatDateIdShort } from "@/lib/time";
import type { DueState, ReceivableAccount } from "@/services/receivables";

type Filter = "ALL" | "DUE_SOON" | "OVERDUE" | "PAID";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "ALL", label: "Semua" },
  { key: "DUE_SOON", label: "Jatuh tempo ≤ 14 hari" },
  { key: "OVERDUE", label: "Lewat jatuh tempo" },
  { key: "PAID", label: "Lunas" },
];

const FILTER_STATES: Record<Filter, DueState[] | null> = {
  ALL: null,
  DUE_SOON: ["DUE_SOON"],
  OVERDUE: ["OVERDUE"],
  PAID: ["LUNAS"],
};

/** Ambang "hampir jatuh tempo" berwarna peringatan; 8–14 hari tampil sebagai informasi. */
const WARN_WITHIN_DAYS = 7;

export function ReceivablesBoard({ accounts }: { accounts: ReceivableAccount[] }) {
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [preset, setPreset] = useState<PaymentPreset>(null);
  const tokenRef = useRef(0);

  const openAccounts = useMemo(() => accounts.filter((a) => a.outstanding > 0), [accounts]);
  const totalOutstanding = openAccounts.reduce((s, a) => s + a.outstanding, 0);

  const visible = useMemo(() => {
    const states = FILTER_STATES[filter];
    const q = query.trim().toLowerCase();
    return accounts.filter(
      (a) => (!states || states.includes(a.dueState)) && (!q || a.customerName.toLowerCase().includes(q)),
    );
  }, [accounts, filter, query]);

  function openPayment(customerId: string) {
    tokenRef.current += 1;
    setPreset({ customerId, token: tokenRef.current });
  }

  return (
    <>
      <PageHeader
        title="Piutang"
        description={`${openAccounts.length} bengkel punya saldo · total ${formatRupiah(totalOutstanding)}`}
        action={
          <button
            type="button"
            disabled={openAccounts.length === 0}
            onClick={() => openPayment(openAccounts[0].customerId)}
            className={btnPrimary}
          >
            Catat pembayaran
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <label htmlFor="receivable-search" className="sr-only">Cari nama bengkel</label>
          <input
            id="receivable-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama bengkel"
            className={`${inputCls} w-full`}
          />
        </div>
        <div role="group" aria-label="Filter piutang" className="flex flex-wrap gap-2">
          {FILTERS.map((chip) => {
            const active = filter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(chip.key)}
                className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${
                  active ? "border-accent bg-accent-soft text-accent" : "border-control text-fg-2 hover:border-accent hover:text-fg"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)] lg:items-start">
        <div className="min-w-0">
          {accounts.length === 0 ? (
            <Empty text="Tidak ada piutang." />
          ) : (
            <div className={tableWrapCls}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                <h2 className="font-semibold">Saldo per bengkel</h2>
                <p className="text-xs text-muted">Menampilkan {visible.length} bengkel</p>
              </div>
              {visible.length === 0 ? (
                <Empty text="Tidak ada bengkel yang cocok dengan pencarian atau filter." />
              ) : (
                <table className={tableCls}>
                  <thead>
                    <tr>
                      <th className={thCls}>Bengkel · nota tertua</th>
                      <th className={`${thCls} text-right`}>Saldo</th>
                      <th className={thCls}>Status · jatuh tempo</th>
                      <th className={thCls}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((a) => (
                      <tr key={a.customerId}>
                        <td className={tdCls}>
                          <Link href={`/receivables/${a.customerId}`} className="font-semibold underline decoration-line underline-offset-4 hover:text-accent">
                            {a.customerName}
                          </Link>
                          <p className="mt-0.5 font-mono text-xs text-muted">{a.oldestInvoiceNumber ?? "–"}</p>
                        </td>
                        <td className={`${tdCls} text-right tabular-nums`}>{formatRupiah(a.outstanding)}</td>
                        <td className={tdCls}>
                          <DueStatus account={a} />
                        </td>
                        <td className={tdCls}>
                          <button
                            type="button"
                            disabled={a.outstanding === 0}
                            onClick={() => openPayment(a.customerId)}
                            className={btnSecondary}
                          >
                            Catat bayar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <p className="border-t border-line px-4 py-3 text-xs text-muted">Diurutkan: jatuh tempo paling dekat</p>
            </div>
          )}
        </div>
        <aside className="min-w-0 lg:sticky lg:top-6">
          <DunningPanel />
        </aside>
      </div>

      <PaymentDialog accounts={accounts} preset={preset} onClose={() => setPreset(null)} />
    </>
  );
}

function DueStatus({ account }: { account: ReceivableAccount }) {
  const { dueState, dueInDays, oldestDueDate } = account;
  const date = oldestDueDate ? formatDateIdShort(new Date(`${oldestDueDate}T00:00:00Z`)) : null;

  if (dueState === "LUNAS") {
    return (
      <>
        <StatusText tone="ok">Lunas</StatusText>
        <p className="mt-0.5 text-xs text-muted">tidak ada tagihan</p>
      </>
    );
  }

  if (dueState === "OVERDUE") {
    return (
      <>
        <StatusText tone="danger">Lewat tempo {Math.abs(dueInDays ?? 0)} hari</StatusText>
        <p className="mt-0.5 text-xs text-muted">jatuh tempo {date}</p>
      </>
    );
  }

  if (dueState === "DUE_SOON") {
    const days = dueInDays ?? 0;
    return (
      <>
        <StatusText tone={days <= WARN_WITHIN_DAYS ? "warn" : "info"}>
          {days === 0 ? "Jatuh tempo hari ini" : `Jatuh tempo ${days} hari`}
        </StatusText>
        <p className="mt-0.5 text-xs text-muted">jatuh tempo {date}</p>
      </>
    );
  }

  if (dueState === "LATER") {
    return (
      <>
        <StatusText tone="info">Belum jatuh tempo</StatusText>
        <p className="mt-0.5 text-xs text-muted">jatuh tempo {date}</p>
      </>
    );
  }

  return <p className="text-xs text-muted">Tanpa jatuh tempo</p>;
}
