import { getDb } from "@/db/client";
import { listMemories } from "@/engine/app-core";
import { appAuth, json } from "../_lib";

export const dynamic = "force-dynamic";

export async function GET() {
  const a = await appAuth({ needRel: true });
  if ("res" in a) return a.res;
  return json({ memories: (await listMemories(getDb(), a.user.id)) ?? [] });
}
