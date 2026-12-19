import type { ReactNode } from "react";
import { DEMO_LABEL } from "@/lib/ai-mode";
import { AlertIcon, CheckIcon, type IconComponent } from "@/components/icons";

export { CATEGORY_LABEL } from "@/lib/labels";

// Semua warna, radius, dan gradien diambil dari token di app/globals.css.
export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center rounded-control bg-metal px-4 text-sm font-bold text-on-accent shadow-[inset_0_1px_0_#fff7,0_2px_8px_#f5a52433] transition-[filter] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:brightness-100";
export const btnGhost =
  "inline-flex min-h-11 items-center justify-center rounded-control border border-line px-4 text-sm font-medium text-text transition-colors hover:border-muted disabled:opacity-50";
/** Dasar item navigasi sidebar dan tombol Keluar. Warna state (default/hover/aktif) diatur pemakainya. */
export const navItemCls =
  "inline-flex min-h-11 items-center gap-3 whitespace-nowrap rounded-control px-3 text-sm transition-colors disabled:opacity-50";
export const inputCls =
  "min-h-11 w-full rounded-control border border-line bg-ink px-3 text-sm text-text placeholder:text-muted focus:border-accent focus:outline-none";
export const labelCls = "mb-1 block text-xs font-medium uppercase tracking-wide text-muted";
export const tableCls = "w-full text-left text-sm [&_tbody_tr:hover]:bg-panel-2";
export const thCls = "border-b border-line bg-ink-2 px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted";
export const tdCls = "border-b border-line/60 px-3 py-3 align-middle";

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="metal-text inline-block text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card border border-line bg-panel p-5 ${className}`}>{children}</section>;
}

export type Tone = "default" | "warn" | "danger";
const TONE_TEXT: Record<Tone, string> = { default: "text-text", warn: "text-warn", danger: "text-danger" };
const TONE_ARC: Record<Tone, string> = { default: "stroke-accent", warn: "stroke-warn", danger: "stroke-danger" };

/**
 * Kartu KPI bergaya instrumen. Busur hanya dipakai jika `progress` diisi dari rasio yang nyata di data
 * (mis. piutang lewat tempo ÷ total piutang). Tanpa `progress`, kartu hanya menampilkan angka.
 * Tone warn/danger menambah ikon peringatan, jadi status tidak hanya lewat warna.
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
    <section className="rounded-card border border-line bg-panel p-4 text-center">
      <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{label}</h2>
      {pct !== undefined ? (
        <svg
          viewBox="0 0 170 100"
          role="img"
          aria-label={`${pct} persen`}
          className="mx-auto mt-2 h-[100px] w-[170px] overflow-visible"
        >
          <path d="M15 90A70 70 0 0 1 155 90" fill="none" strokeWidth={12} pathLength={100} className="stroke-line" />
          <path
            d="M15 90A70 70 0 0 1 155 90"
            fill="none"
            strokeWidth={12}
            pathLength={100}
            strokeDasharray={`${pct} 100`}
            className={TONE_ARC[tone]}
          />
        </svg>
      ) : null}
      <p className={`mt-2 flex items-center justify-center gap-2 text-2xl font-semibold tabular-nums ${TONE_TEXT[tone]}`}>
        {tone !== "default" ? <AlertIcon className="size-5 shrink-0" /> : null}
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </section>
  );
}

const STATUS_TEXT: Record<Tone | "ok", string> = { ok: "text-ok", default: "text-muted", warn: "text-warn", danger: "text-danger" };

/** Status berikon + teks. Warna saja tidak dipakai sebagai satu-satunya pembeda. */
export function StatusText({
  tone,
  children,
  icon,
}: {
  tone: Tone | "ok";
  children: ReactNode;
  icon?: IconComponent;
}) {
  const Icon = icon ?? (tone === "ok" ? CheckIcon : tone === "default" ? undefined : AlertIcon);
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${STATUS_TEXT[tone]}`}>
      {Icon ? <Icon className="size-3.5 shrink-0" /> : null}
      {children}
    </span>
  );
}

export function Empty({ text }: { text: string }) {
  return <p className="py-10 text-center text-sm text-muted">{text}</p>;
}

export function Notice({ tone, children }: { tone: "ok" | "error" | "info"; children: ReactNode }) {
  const cls =
    tone === "ok"
      ? "border-ok/40 bg-ok/10 text-ok"
      : tone === "error"
        ? "border-danger/40 bg-danger/10 text-danger"
        : "border-accent/40 bg-accent/10 text-accent";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-control border px-4 py-3 text-sm ${cls}`}>
      {children}
    </div>
  );
}

/** Label kecil yang wajib tampil di setiap hasil dummy agar tidak terlihat seperti fitur yang sudah jalan. */
export function DemoTag() {
  return (
    <span className="inline-flex items-center rounded-full border border-accent/50 px-2 py-0.5 text-[11px] font-medium text-accent">
      {DEMO_LABEL}
    </span>
  );
}

export const TYPE_LABEL: Record<string, string> = { RETAIL: "Eceran", WORKSHOP: "Bengkel", WHOLESALE: "Grosir" };
