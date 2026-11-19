import { getDb } from "@/db/client";
import { handleReconcile } from "@/engine/reconcile";
import { appAuth, fail, json, readJson } from "../_lib";

export const dynamic = "force-dynamic";

/** 이별 뒤 재시작(사과 입력). body {text}. 웹 sendApology와 같은 엔진 함수. */
export async function POST(req: Request) {
  const a = await appAuth({ needRel: true });
  if ("res" in a) return a.res;
  const b = await readJson(req);
  if (!b || typeof b.text !== "string") return fail("invalid", 400);
  const r = await handleReconcile({ db: getDb() }, a.user.id, b.text);
  return json({ result: r === "accepted" || r === "declined" || r === "too_early" ? r : "other" });
}
