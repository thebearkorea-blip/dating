import { now as clockNow } from "@/clock";
import { getDb } from "@/db/client";
import { reportReply } from "@/engine/support";
import { appAuth, fail, json, readJson } from "../../../_lib";

export const dynamic = "force-dynamic";

/** body {reason: "inappropriate"|"hurtful"|"out_of_character"|"other"}. 내 관계의 도착한 그의 메시지만. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await appAuth();
  if ("res" in a) return a.res;
  const b = await readJson(req);
  if (!b) return fail("invalid", 400);
  const { id } = await ctx.params;
  const r = await reportReply(getDb(), a.user.id, id, b.reason, clockNow());
  if (r === "ok") return json({ ok: true });
  if (r === "not_found") return fail("not_found", 404);
  return fail(r === "invalid" ? "invalid" : "failed", r === "invalid" ? 400 : 500);
}
