import { getDb } from "@/db/client";
import { deleteAllConversations } from "@/engine/data-deletion";
import { appAuth, json } from "../_lib";

export const dynamic = "force-dynamic";

/** 대화·기억만 지우고 관계는 처음으로 되돌린다(웹 deleteAllConversations와 같은 엔진 함수). */
export async function DELETE() {
  const a = await appAuth();
  if ("res" in a) return a.res;
  await deleteAllConversations(getDb(), a.user.id);
  return json({ ok: true });
}
