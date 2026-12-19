import { cookies } from "next/headers";
import { assertJsonMutation, handleRoute, jsonOk, readJson } from "@/lib/api";
import { login, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { loginSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  return handleRoute(async (requestId) => {
    assertJsonMutation(request);
    const body = loginSchema.parse(await readJson(request));
    const { token, expiresAt } = await login(body.email, body.password);
    (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
    return jsonOk({ loggedIn: true }, { requestId, message: "Login berhasil" });
  });
}
