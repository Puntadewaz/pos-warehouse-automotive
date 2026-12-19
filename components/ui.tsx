import type { ReactNode } from "react";
import { DEMO_LABEL } from "@/lib/ai-mode";

export { CATEGORY_LABEL } from "@/lib/labels";

export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-accent px-4 text-sm font-semibold text-ink transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhost =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-line px-4 text-sm font-medium text-text transition-colors hover:border-muted disabled:opacity-50";
/** Dasar item navigasi sidebar dan tombol Keluar. Warna state (default/hover/aktif) diatur pemakainya. */
export const navItemCls =
  "inline-flex min-h-11 items-center gap-3 whitespace-nowrap rounded-lg px-3 text-sm transition-colors disabled:opacity-50";
export const inputCls =
  "min-h-11 w-full rounded-lg border border-line bg-ink px-3 text-sm text-text placeholder:text-muted focus:border-accent focus:outline-none";
export const labelCls = "mb-1 block text-xs font-medium uppercase tracking-wide text-muted";
export const tableCls = "w-full text-left text-sm";
export const thCls = "border-b border-line px-3 py-2 text-xs font-medium uppercase tracking-wide text-muted";
export const tdCls = "border-b border-line/60 px-3 py-3 align-middle";

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-line bg-panel p-5 ${className}`}>{children}</section>;
}

export function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "warn" | "danger" }) {
  const toneCls = tone === "danger" ? "text-danger" : tone === "warn" ? "text-warn" : "text-text";
  return (
    <Card>
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tabular-nums ${toneCls}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </Card>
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
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${cls}`}>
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
