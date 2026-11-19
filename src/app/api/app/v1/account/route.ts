import { getDb } from "@/db/client";
import { deleteAccountCore } from "@/engine/app-core";
import { appAuth, fail, json } from "../_lib";

export const dynamic = "force-dynamic";

/** 구독 해지가 실패하면 삭제하지 않고 502 billing. */
export async function DELETE() {
  const a = await appAuth();
  if ("res" in a) return a.res;
  return (await deleteAccountCore(getDb(), a.user)) === "ok" ? json({ ok: true }) : fail("billing", 502);
}
