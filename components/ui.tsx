import type { ReactNode } from "react";
import { DEMO_LABEL } from "@/lib/ai-mode";
import { AlertIcon, CheckIcon, InfoIcon, SparkleIcon, type IconComponent } from "@/components/icons";

export { CATEGORY_LABEL } from "@/lib/labels";

// Semua warna, radius, dan font diambil dari token di app/globals.css (@theme). Jangan tulis hex di sini.

/* ---------- tombol ---------- */

/** Aksi utama: satu per layar. Amber solid, tanpa gradien. */
export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-accent px-5 text-sm font-semibold text-on-accent transition-colors duration-150 ease-soft hover:bg-accent-hover active:bg-accent-pressed disabled:cursor-not-allowed disabled:opacity-40";

/** Aksi sekunder: permukaan terang dengan border kontrol, menyala amber saat hover. */
export const btnSecondary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-control bg-raised px-5 text-sm font-semibold text-fg transition-colors duration-150 ease-soft hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-40";

/** Aksi tersier tanpa kotak. */
export const btnGhost =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-sm font-semibold text-fg-2 transition-colors duration-150 ease-soft hover:bg-raised hover:text-fg disabled:cursor-not-allowed disabled:opacity-40";

/** Tombol AI: teks amber tanpa kotak, garis bawah saat hover. Keputusan founder. */
export const btnAi =
  "inline-flex min-h-11 items-center gap-2 px-1 text-sm font-semibold text-accent underline-offset-[5px] transition-colors duration-150 ease-soft hover:text-accent-hover hover:underline disabled:cursor-not-allowed disabled:opacity-40";

/** Dasar item navigasi sidebar. Warna state diatur pemakainya. */
export const navItemCls =
  "relative inline-flex min-h-11 items-center gap-3 whitespace-nowrap rounded-control px-3 text-sm font-medium transition-colors duration-150 ease-soft disabled:opacity-50";

/** Segmen pilihan (mis. Tunai/Tempo). Item aktif diisi amber. */
export function segItemCls(active: boolean) {
  return `min-h-11 flex-1 rounded-sm px-3 text-sm font-semibold transition-colors duration-150 ease-soft ${
    active ? "bg-accent text-on-accent" : "text-fg-2 hover:text-fg"
  }`;
}
export const segCls = "inline-flex w-full gap-1 rounded-control border border-control bg-raised p-1";

/* ---------- form & tabel ---------- */

export const inputCls =
  "min-h-11 w-full min-w-0 rounded-control border border-control bg-raised px-3.5 text-sm text-fg placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger";
export const labelCls = "mb-1.5 block text-meta font-semibold text-fg-2";
export const tableWrapCls = "overflow-x-auto rounded-card border border-line bg-surface";
export const tableCls =
  "w-full border-collapse text-left text-sm [&_tbody_tr:hover_td]:bg-raised [&_tbody_tr:last-child_td]:border-b-0";
export const thCls =
  "whitespace-nowrap border-b border-line bg-raised px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-muted";
export const tdCls = "border-b border-line px-4 py-3 align-middle";

/* ---------- layout & kartu ---------- */

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-page-title font-bold tracking-[0.02em] text-fg">{title}</h1>
        {description ? <p className="mt-2 text-meta text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** Kartu permukaan. `flush` menghilangkan padding, untuk kartu yang berisi tabel atau daftar penuh-lebar. */
export function Card({ children, className = "", flush = false }: { children: ReactNode; className?: string; flush?: boolean }) {
  return <section className={`min-w-0 rounded-card border border-line bg-surface ${flush ? "" : "p-5"} ${className}`}>{children}</section>;
}

/** Header kartu: judul di kiri, meta/aksi di kanan, garis bawah tipis. */
export function CardHeader({ title, meta, action, id }: { title: ReactNode; meta?: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <h2 id={id} className="text-base font-semibold text-fg">{title}</h2>
        {meta ? <span className="text-meta text-muted">{meta}</span> : null}
      </div>
      {action}
    </div>
  );
}

export type Tone = "default" | "warn" | "danger";
const TONE_TEXT: Record<Tone, string> = { default: "text-fg", warn: "text-warn", danger: "text-danger" };
const TONE_BAR: Record<Tone, string> = { default: "bg-accent", warn: "bg-warn", danger: "bg-danger" };

/**
 * Kartu KPI. Angka besar memakai font display. Bar progres hanya jika `progress` diisi dari rasio nyata
 * di data (mis. lewat jatuh tempo ÷ total piutang). Tone warn/danger menambah ikon, jadi status tidak hanya lewat warna.
 */
export function Kpi({
  label,
  value,
  hint,
  tone = "default",
  progress,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: Tone;
  progress?: number;
}) {
  const pct = progress === undefined ? undefined : Math.min(100, Math.max(0, Math.round(progress)));
  return (
    <section className="min-w-0 rounded-card border border-line bg-surface p-5">
      <h2 className="text-meta font-medium text-fg-2">{label}</h2>
      <p className={`mt-2 font-display text-kpi font-bold tabular-nums ${TONE_TEXT[tone]}`}>{value}</p>
      {pct !== undefined ? (
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken"
        >
          <div className={`h-full rounded-full ${TONE_BAR[tone]}`} style={{ width: `${pct}%` }} />
        </div>
      ) : null}
      {hint ? (
        <p className={`mt-2 flex items-center gap-1.5 text-meta ${tone === "default" ? "text-muted" : TONE_TEXT[tone]}`}>
          {tone !== "default" ? <AlertIcon className="size-3.5 shrink-0" /> : null}
          {hint}
        </p>
      ) : null}
    </section>
  );
}

/* ---------- status, rak, dan label ---------- */

type StatusTone = Tone | "ok" | "info";
const STATUS_TEXT: Record<StatusTone, string> = {
  ok: "text-ok",
  info: "text-info",
  default: "text-muted",
  warn: "text-warn",
  danger: "text-danger",
};

/** Status berikon + teks. Warna saja tidak dipakai sebagai satu-satunya pembeda. */
export function StatusText({ tone, children, icon }: { tone: StatusTone; children: ReactNode; icon?: IconComponent }) {
  const Icon =
    icon ??
    (tone === "ok" ? CheckIcon : tone === "info" ? InfoIcon : tone === "default" ? undefined : AlertIcon);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold ${STATUS_TEXT[tone]}`}>
      {Icon ? <Icon className="size-3.5 shrink-0" /> : null}
      {children}
    </span>
  );
}

/** Kode rak seperti pelat nomor: mono kuning, bingkai kuning tipis. Elemen khas gudang. */
export function ShelfCode({ code }: { code: string }) {
  return (
    <span className="inline-block whitespace-nowrap rounded-plate border-[1.5px] border-accent-line px-1.5 py-1 font-mono text-xs font-semibold leading-none tracking-[0.08em] text-accent">
      {code}
    </span>
  );
}

export function Empty({ text }: { text: string }) {
  return <p className="py-10 text-center text-meta text-muted">{text}</p>;
}

export function Notice({ tone, children }: { tone: "ok" | "error" | "info"; children: ReactNode }) {
  const cls =
    tone === "ok"
      ? "border-ok/40 bg-ok/10 text-ok"
      : tone === "error"
        ? "border-danger/40 bg-danger/10 text-danger"
        : "border-info/40 bg-info/10 text-info";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-control border px-4 py-3 text-sm ${cls}`}>
      {children}
    </div>
  );
}

/** Label wajib di setiap hasil dummy AI agar tidak terlihat seperti fitur yang sudah jalan. */
export function DemoTag() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-line px-2.5 py-1 text-xs font-semibold text-accent">
      <SparkleIcon className="size-3 shrink-0" />
      {DEMO_LABEL}
    </span>
  );
}

export const TYPE_LABEL: Record<string, string> = { RETAIL: "Eceran", WORKSHOP: "Bengkel", WHOLESALE: "Grosir" };
