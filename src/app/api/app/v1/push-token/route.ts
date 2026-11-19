import { and, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { pushSubscriptions } from "@/db/schema/index";
import { appAuth, fail, json, readJson } from "../_lib";

export const dynamic = "force-dynamic";

const EXPO_TOKEN = /^Expo(nent)?PushToken\[[^\]\s]{1,200}\]$/;
const tokenOf = (b: Record<string, unknown> | null): string | null => (b && typeof b.token === "string" && EXPO_TOKEN.test(b.token) ? b.token : null);

/** body: {token: "ExponentPushToken[...]"}. 같은 토큰이 다른 사용자에게 있으면 이 사용자로 옮긴다. 200 {ok:true}. */
export async function POST(req: Request) {
  const a = await appAuth();
  if ("res" in a) return a.res;
  const token = tokenOf(await readJson(req));
  if (!token) return fail("invalid", 400);
  await getDb()
    .insert(pushSubscriptions)
    .values({ userId: a.user.id, kind: "expo", endpoint: token })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId: a.user.id, kind: "expo", p256dh: null, auth: null } });
  return json({ ok: true });
}

/** body: {token}. 이 사용자의 토큰만 지운다(없어도 200). */
export async function DELETE(req: Request) {
  const a = await appAuth();
  if ("res" in a) return a.res;
  const token = tokenOf(await readJson(req));
  if (!token) return fail("invalid", 400);
  await getDb().delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, token), eq(pushSubscriptions.userId, a.user.id), eq(pushSubscriptions.kind, "expo")));
  return json({ ok: true });
}
