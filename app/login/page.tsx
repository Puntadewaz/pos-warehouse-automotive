import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";
import { CarIcon } from "@/components/icons";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-accent text-on-accent">
            <CarIcon className="size-5" />
          </span>
          <div>
            <p className="font-display text-base font-bold uppercase tracking-[0.04em] text-fg">Gudang Part</p>
            <p className="text-meta text-muted">Demo · masuk dengan akun demo</p>
          </div>
        </div>
        {/* Garis amber 4px di tepi atas kartu: ciri khas panel instrumen (tokens.json: accent-top-rule). */}
        <section className="overflow-hidden rounded-modal border border-line bg-surface">
          <div aria-hidden="true" className="h-1 bg-accent" />
          <div className="p-6">
            <h1 className="font-display text-xl font-bold tracking-[0.01em] text-fg">Masuk</h1>
            <p className="mt-1 mb-6 text-meta text-muted">Gudang &amp; Penjualan Sparepart</p>
            <LoginForm />
          </div>
        </section>
      </div>
    </main>
  );
}
