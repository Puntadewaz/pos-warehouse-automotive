"use client";

import { messageForCode } from "@/lib/client-messages";

export type ApiResult<T> =
  | { ok: true; data: T; message: string }
  | { ok: false; code: string; message: string; errors: Record<string, string[]>; details: unknown };

/** Kunci idempotensi dibuat sekali per form, sehingga klik ganda atau retry tidak menggandakan data. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

export async function apiPost<T>(url: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
    });
    const json = (await response.json().catch(() => null)) as
      | { success: true; data: T; message: string }
      | { success: false; code: string; errors?: Record<string, string[]>; details?: unknown }
      | null;
    if (json?.success) return { ok: true, data: json.data, message: json.message };
    const code = json && !json.success ? json.code : "INTERNAL_ERROR";
    return {
      ok: false,
      code,
      message: messageForCode(code),
      errors: json && !json.success ? (json.errors ?? {}) : {},
      details: json && !json.success ? (json.details ?? null) : null,
    };
  } catch {
    return { ok: false, code: "INTERNAL_ERROR", message: "Koneksi terputus. Periksa jaringan lalu coba lagi.", errors: {}, details: null };
  }
}

export async function apiGet<T>(url: string): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, { credentials: "same-origin" });
    const json = (await response.json().catch(() => null)) as
      | { success: true; data: T; message: string }
      | { success: false; code: string; errors?: Record<string, string[]>; details?: unknown }
      | null;
    if (json?.success) return { ok: true, data: json.data, message: json.message };
    const code = json && !json.success ? json.code : "INTERNAL_ERROR";
    return { ok: false, code, message: messageForCode(code), errors: {}, details: null };
  } catch {
    return { ok: false, code: "INTERNAL_ERROR", message: "Koneksi terputus. Periksa jaringan lalu coba lagi.", errors: {}, details: null };
  }
}

export function formatIdr(amount: number): string {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount);
}
