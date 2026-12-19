import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";
import { Card } from "@/components/ui";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Demo</p>
          <h1 className="metal-text mt-2 inline-block text-2xl font-semibold tracking-tight">Gudang &amp; Penjualan Sparepart</h1>
          <p className="mt-1 text-sm text-muted">Masuk dengan akun demo.</p>
        </div>
        <Card>
          <LoginForm />
        </Card>
      </div>
    </main>
  );
}
