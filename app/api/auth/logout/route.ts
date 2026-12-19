import { cookies } from "next/headers";
import { assertJsonMutation, handleRoute, jsonOk } from "@/lib/api";
import { revokeSession, SESSION_COOKIE } from "@/lib/auth";

export async function POST(request: Request) {
  return handleRoute(async (requestId) => {
    assertJsonMutation(request);
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (token) await revokeSession(token);
    store.delete(SESSION_COOKIE);
    return jsonOk({ loggedIn: false }, { requestId, message: "Berhasil keluar" });
  });
}
