import { now as clockNow } from "@/clock";
import { getDb } from "@/db/client";
import { loadAppHim } from "@/engine/app-core";
import { appAuth, fail, json } from "../_lib";

export const dynamic = "force-dynamic";

export async function GET() {
  const a = await appAuth({ needRel: true });
  if ("res" in a) return a.res;
  const body = await loadAppHim(getDb(), a.user.id, clockNow());
  return body ? json(body) : fail("not_found", 404);
}
