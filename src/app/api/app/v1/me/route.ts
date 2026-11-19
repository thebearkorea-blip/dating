import { now as clockNow } from "@/clock";
import { getDb } from "@/db/client";
import { loadAppMe } from "@/engine/app-core";
import { appAuth, json } from "../_lib";

export const dynamic = "force-dynamic";

export async function GET() {
  const a = await appAuth();
  if ("res" in a) return a.res;
  return json(await loadAppMe(getDb(), a.user, clockNow()));
}
