"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, apiPut, formatIdr, newIdempotencyKey } from "@/lib/api-client";
import { btnPrimary, inputCls, Notice, ShelfCode, tableCls, tableWrapCls, tdCls, thCls } from "@/components/ui";

export type OpnameRow = { id: string; name: string; rack: string; systemQty: number; unitCost: number };

/** Hitung fisik per rak. Selisih dinilai dalam rupiah dan wajib diberi alasan sebelum disimpan. */
export function OpnameForm({ rows }: { rows: OpnameRow[] }) {
  const router = useRouter();
  const [idempotencyKey, setIdempotencyKey] = useState(() => newIdempotencyKey());
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [draftNote, setDraftNote] = useState<string | null>(null);

  // Pulihkan draf opname pengguna saat form dibuka (hanya jika belum ada isian).
  useEffect(() => {
    let cancelled = false;
    apiGet<{ payload: { note: string; counts: Record<string, string>; reasons: Record<string, string> } | null }>("/api/drafts/OPNAME").then((res) => {
      if (cancelled || !res.ok || !res.data.payload) return;
      const draft = res.data.payload;
      if (Object.keys(draft.counts).length === 0) return;
      setNote(draft.note);
      setCounts(draft.counts);
      setReasons(draft.reasons);
      setDraftNote("Draf opname dipulihkan. Stok sistem bisa sudah berubah.");
    });
    return () => {
      cancelled = true;
    };
    // Hanya saat form dibuka.
  }, []);

  async function saveDraftNow() {
    const filledCounts = Object.fromEntries(Object.entries(counts).filter(([, v]) => v !== ""));
    const res = await apiPut<{ updatedAt: string }>("/api/drafts/OPNAME", { note, counts: filledCounts, reasons });
    setDraftNote(res.ok ? "Draf tersimpan. Stok belum berubah." : res.message);
  }

  const diffs = useMemo(
    () =>
      rows
        .map((r) => {
          const raw = counts[r.id];
          if (raw === undefined || raw === "") return null;
          const counted = Number(raw);
          const diff = counted - r.systemQty;
          return { ...r, counted, diff, value: diff * r.unitCost };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null && x.diff !== 0),
    [rows, counts],
  );
  const netValue = diffs.reduce((s, d) => s + d.value, 0);
  // Filter rak hanya di sisi klien: hitungan yang sudah diketik tetap ada saat pindah rak.
  // Pilihan ganda: beberapa rak sekaligus membentuk satu sesi (mis. rak M, R, F). Kosong = semua rak.
  const [selectedRacks, setSelectedRacks] = useState<string[]>([]);
  const rackLetters = useMemo(() => [...new Set(rows.map((r) => r.rack.charAt(0)))].sort(), [rows]);
  const visibleRows = selectedRacks.length ? rows.filter((r) => selectedRacks.includes(r.rack.charAt(0))) : rows;
  function toggleRack(letter: string) {
    setSelectedRacks((current) => (current.includes(letter) ? current.filter((l) => l !== letter) : [...current, letter]));
  }

  async function submit() {
    setPending(true);
    setError(null);
    setOk(null);
    setFieldErrors({});
    const lines = Object.entries(counts)
      .filter(([, v]) => v !== "")
      .map(([partId, v]) => ({ partId, countedQty: Number(v), reason: reasons[partId]?.trim() || null }));
    const res = await apiPost<{ lines: { diffQty: number }[] }>("/api/stock/opname", {
      idempotencyKey,
      note: note.trim() || null,
      lines,
    });
    setPending(false);
    if (res.ok) {
      setOk(`Opname tersimpan. ${res.data.lines.filter((l) => l.diffQty !== 0).length} barang berselisih.`);
      setCounts({});
      setReasons({});
      setNote("");
      setDraftNote(null);
      void apiPut("/api/drafts/OPNAME", { note: "", counts: {}, reasons: {} });
      setIdempotencyKey(newIdempotencyKey());
      router.refresh();
      return;
    }
    setError(res.message);
    setFieldErrors(res.errors);
  }

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Filter rak" className="flex flex-wrap gap-2">
        {[{ key: "", label: "Semua rak" }, ...rackLetters.map((l) => ({ key: l, label: `Rak ${l}` }))].map((chip) => {
          const active = chip.key === "" ? selectedRacks.length === 0 : selectedRacks.includes(chip.key);
          return (
            <button
              key={chip.key || "all"}
              type="button"
              aria-pressed={active}
              onClick={() => (chip.key === "" ? setSelectedRacks([]) : toggleRack(chip.key))}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold ${
                active ? "border-accent bg-accent-soft text-accent" : "border-control text-fg-2 hover:border-accent hover:text-fg"
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>
      <div className={tableWrapCls}>
        <table className={tableCls}>
          <thead>
            <tr>
              <th className={thCls}>Rak</th>
              <th className={thCls}>Part</th>
              <th className={`${thCls} text-right`}>Stok sistem</th>
              <th className={`${thCls} text-right`}>Hitung fisik</th>
              <th className={`${thCls} text-right`}>Selisih</th>
              <th className={`${thCls} text-right`}>Nilai</th>
              <th className={thCls}>Alasan selisih</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => {
              const raw = counts[r.id];
              const diff = raw === undefined || raw === "" ? 0 : Number(raw) - r.systemQty;
              const err = fieldErrors[r.id];
              return (
                <tr key={r.id}>
                  <td className={tdCls}><ShelfCode code={r.rack} /></td>
                  <td className={tdCls}>{r.name}</td>
                  <td className={`${tdCls} text-right tabular-nums`}>{r.systemQty}</td>
                  <td className={`${tdCls} text-right`}>
                    <input
                      aria-label={`Hitung fisik ${r.name}`}
                      inputMode="numeric"
                      value={raw ?? ""}
                      placeholder={String(r.systemQty)}
                      onChange={(e) => setCounts((p) => ({ ...p, [r.id]: e.target.value.replace(/[^0-9]/g, "") }))}
                      aria-invalid={err ? true : undefined}
                      className={`${inputCls} ml-auto w-28 text-right tabular-nums`}
                    />
                  </td>
                  <td className={`${tdCls} text-right tabular-nums ${diff < 0 ? "text-danger" : diff > 0 ? "text-ok" : "text-muted"}`}>
                    {diff > 0 ? "+" : ""}{diff}
                  </td>
                  <td className={`${tdCls} text-right tabular-nums text-muted`}>{diff !== 0 ? formatIdr(diff * r.unitCost) : "–"}</td>
                  <td className={tdCls}>
                    {diff !== 0 ? (
                      <input
                        aria-label={`Alasan ${r.name}`}
                        value={reasons[r.id] ?? ""}
                        onChange={(e) => setReasons((p) => ({ ...p, [r.id]: e.target.value }))}
                        placeholder="Contoh: rusak, salah catat"
                        maxLength={200}
                        className={inputCls}
                      />
                    ) : null}
                    {err ? <p className="mt-1 text-xs text-danger">{err[0]}</p> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
        <div>
          <label htmlFor="opname-note" className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted">Catatan (opsional)</label>
          <input id="opname-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className={inputCls} />
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-muted">Selisih bersih ({diffs.length} barang)</p>
          <p className={`text-xl font-semibold tabular-nums ${netValue < 0 ? "text-danger" : netValue > 0 ? "text-ok" : "text-fg"}`}>{formatIdr(netValue)}</p>
        </div>
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {ok ? <Notice tone="ok">{ok}</Notice> : null}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={pending || Object.values(counts).every((v) => v === "")} onClick={submit} className={btnPrimary}>
          {pending ? "Menyimpan…" : "Simpan stok opname"}
        </button>
        <button
          type="button"
          disabled={pending || Object.values(counts).every((v) => v === "")}
          onClick={() => void saveDraftNow()}
          className="inline-flex min-h-11 items-center rounded-control border border-control px-5 text-sm font-semibold text-fg-2 hover:border-accent hover:text-fg disabled:opacity-40"
        >
          Simpan sementara
        </button>
        {draftNote ? <p role="status" className="text-xs text-muted">{draftNote}</p> : null}
      </div>
    </div>
  );
}
