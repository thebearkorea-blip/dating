import { now as clockNow } from "@/clock";
import { getDb } from "@/db/client";
import { setUserReaction } from "@/engine/reactions";
import { appAuth, fail, json, readJson } from "../../../_lib";

export const dynamic = "force-dynamic";

/** body {emoji: string|null}. null이면 취소. 허용 목록·소유·도착·보낸 사람 검사는 엔진이 한다. */
export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await appAuth();
  if ("res" in a) return a.res;
  const b = await readJson(req);
  if (!b || !("emoji" in b) || (b.emoji !== null && typeof b.emoji !== "string")) return fail("invalid", 400);
  const { id } = await ctx.params;
  const r = await setUserReaction(getDb(), a.user.id, id, b.emoji, clockNow());
  if (r === "ok") return json({ ok: true });
  return fail(r === "invalid" ? "invalid" : "not_found", r === "invalid" ? 400 : 404);
}
