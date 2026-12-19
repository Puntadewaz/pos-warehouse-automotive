import { AppError, assertJsonMutation, handleRoute, jsonOk, readJson } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { draftSchemas, isDraftKind } from "@/lib/draft-schemas";
import { getDraft, saveDraft } from "@/services/drafts";

type Context = { params: Promise<{ kind: string }> };

async function resolveKind(context: Context) {
  const { kind } = await context.params;
  if (!isDraftKind(kind)) throw new AppError(404, "NOT_FOUND", "Jenis draf tidak dikenal");
  return kind;
}

// Draf hanya bisa dibaca dan diubah oleh pemiliknya (ID dari sesi, bukan dari URL).
export async function GET(_request: Request, context: Context) {
  return handleRoute(async (requestId) => {
    const user = await requireUser();
    const kind = await resolveKind(context);
    const draft = await getDraft(user.id, kind);
    return jsonOk({ kind, payload: draft?.payload ?? null, updatedAt: draft?.updatedAt ?? null }, { requestId });
  });
}

export async function PUT(request: Request, context: Context) {
  return handleRoute(async (requestId) => {
    const user = await requireUser();
    assertJsonMutation(request);
    const kind = await resolveKind(context);
    const payload = draftSchemas[kind].parse(await readJson(request));
    const saved = await saveDraft(user.id, kind, payload);
    return jsonOk({ kind, updatedAt: saved.updatedAt }, { requestId, message: "Draf tersimpan" });
  });
}
