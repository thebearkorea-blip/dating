import { now as clockNow } from "@/clock";
import { after } from "next/server";
import { getDb } from "@/db/client";
import { loadChatPage, sendUserMessage } from "@/engine/app-core";
import { appAuth, fail, json, readJson } from "../_lib";

export const dynamic = "force-dynamic";

/** ?before=<id>&limit=50 | ?after=<id> | ?around=<id> | (없음=최신). 웹 /api/chat/messages와 같은 응답. */
export async function GET(req: Request) {
  const a = await appAuth({ needRel: true });
  if ("res" in a) return a.res;
  const p = new URL(req.url).searchParams;
  const body = await loadChatPage(getDb(), a.user.id, { after: p.get("after"), before: p.get("before"), around: p.get("around"), limit: p.get("limit") }, clockNow());
  if (!body) return fail("not_found", 404);
  return json(body);
}

/** 웹 sendMessage와 같은 공유 함수. 한도·안전 검사는 답장 생성(generateReplyFor) 안에서 같이 걸린다. */
export async function POST(req: Request) {
  const a = await appAuth({ needRel: true });
  if ("res" in a) return a.res;
  const b = await readJson(req);
  if (!b || typeof b.id !== "string" || typeof b.text !== "string" || (b.replyTo != null && typeof b.replyTo !== "string")) return fail("invalid", 400);
  const { result, reply } = await sendUserMessage(getDb(), a.user.id, b.text, b.id, (b.replyTo as string | null | undefined) ?? null);
  if (reply) after(reply);
  return json(result, result.ok || result.limited ? 200 : 400);
}
