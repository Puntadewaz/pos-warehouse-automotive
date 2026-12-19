import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

// Kode error stabil untuk frontend. Frontend memetakan kode ke pesan manusiawi,
// jadi pesan dari server tidak perlu di-parse.
export type ErrorCode =
  | "VALIDATION_FAILED"
  | "UNAUTHENTICATED"
  | "FORBIDDEN_ORIGIN"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "NOT_FOUND"
  | "INSUFFICIENT_STOCK"
  | "OVERPAYMENT"
  | "INVALID_STATE"
  | "ADJUSTMENT_REASON_REQUIRED"
  | "LOGIN_FAILED"
  | "ACCOUNT_LOCKED"
  | "AI_NOT_CONFIGURED"
  | "AI_UNAVAILABLE"
  | "AI_PARSE_FAILED"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly errors?: Record<string, string[]>,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function newRequestId(): string {
  return randomUUID();
}

export function jsonOk<T>(
  data: T,
  init: { status?: number; requestId: string; message?: string; meta?: Record<string, unknown> },
): NextResponse {
  return NextResponse.json(
    { success: true, message: init.message ?? "OK", data, meta: init.meta ?? {} },
    { status: init.status ?? 200, headers: { "X-Request-Id": init.requestId } },
  );
}

function jsonFail(
  status: number,
  code: ErrorCode,
  message: string,
  requestId: string,
  errors?: Record<string, string[]>,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    { success: false, message, code, errors: errors ?? {}, details: details ?? null, requestId },
    { status, headers: { "X-Request-Id": requestId } },
  );
}

/**
 * Membungkus route handler: menangani error secara konsisten dan tidak pernah
 * membocorkan stack trace atau detail database ke klien.
 */
export async function handleRoute(
  handler: (requestId: string) => Promise<NextResponse>,
): Promise<NextResponse> {
  const requestId = newRequestId();
  try {
    return await handler(requestId);
  } catch (error) {
    if (error instanceof AppError) {
      return jsonFail(error.status, error.code, error.message, requestId, error.errors, error.details);
    }
    if (error instanceof ZodError) {
      const errors: Record<string, string[]> = {};
      for (const issue of error.issues) {
        const key = issue.path.join(".") || "_";
        errors[key] = [...(errors[key] ?? []), issue.message];
      }
      return jsonFail(400, "VALIDATION_FAILED", "Data tidak valid", requestId, errors);
    }
    // Detail asli hanya masuk log server, dengan requestId untuk pelacakan.
    console.error(JSON.stringify({ level: "error", requestId, name: (error as Error)?.name, message: (error as Error)?.message }));
    return jsonFail(500, "INTERNAL_ERROR", "Terjadi kesalahan di server", requestId);
  }
}

/** Mutasi hanya menerima JSON dan dari origin yang sama (defense-in-depth terhadap CSRF). */
export function assertJsonMutation(request: Request): void {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    throw new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Gunakan Content-Type application/json");
  }
  const origin = request.headers.get("origin");
  if (origin) {
    const host = request.headers.get("host");
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (!host || originHost !== host) {
      throw new AppError(403, "FORBIDDEN_ORIGIN", "Permintaan dari origin yang tidak diizinkan");
    }
  }
}

export async function readJson(request: Request): Promise<unknown> {
  // Batasi ukuran payload untuk mencegah body raksasa.
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > 256 * 1024) {
    throw new AppError(413, "VALIDATION_FAILED", "Payload terlalu besar");
  }
  try {
    return await request.json();
  } catch {
    throw new AppError(400, "VALIDATION_FAILED", "Body JSON tidak valid");
  }
}
