import { getDb } from "@/db/client";
import { deleteMemoryCore } from "@/engine/app-core";
import { appAuth, fail, json } from "../../_lib";

export const dynamic = "force-dynamic";

/** 내 관계의 기억만. 남의 것·없는 것·이미 지운 것은 404. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const a = await appAuth();
  if ("res" in a) return a.res;
  const { id } = await ctx.params;
  return (await deleteMemoryCore(getDb(), a.user.id, id)) === "ok" ? json({ ok: true }) : fail("not_found", 404);
}
