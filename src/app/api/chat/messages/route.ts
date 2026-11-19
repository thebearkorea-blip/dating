import { getCurrentUser } from "@/auth/index";
import { now as clockNow } from "@/clock";
import { getDb } from "@/db/client";
import { loadChatPage } from "@/engine/app-core";

export const dynamic = "force-dynamic";

const notFound = () => new Response(null, { status: 404 });

/** ?after=<id> | ?before=<id>&limit=50 | ?around=<id> | (없음=최신). 선택적 ?rel=<id>는 본인 관계일 때만. */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  const p = new URL(req.url).searchParams;
  const body = await loadChatPage(getDb(), user.id, { after: p.get("after"), before: p.get("before"), around: p.get("around"), limit: p.get("limit"), rel: p.get("rel") }, clockNow());
  if (!body) return notFound();
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
