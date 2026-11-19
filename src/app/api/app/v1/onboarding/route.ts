import { getDb } from "@/db/client";
import { completeOnboardingCore } from "@/engine/app-core";
import { appAuth, fail, json, readJson } from "../_lib";

export const dynamic = "force-dynamic";

/** 앱은 18세 이상 전용. 13 미만·14~17은 관계를 만들지 않고 403 underage. */
export async function POST(req: Request) {
  const a = await appAuth();
  if ("res" in a) return a.res;
  const b = await readJson(req);
  if (!b) return fail("invalid", 400);
  const { result } = await completeOnboardingCore(
    getDb(),
    a.user,
    { displayName: b.displayName, city: b.city, tz: b.timezone, birthYear: b.birthYear, aiNotice: b.aiNotice === true, terms: b.terms === true && b.aiTransferConsent === true },
    { adultOnly: true },
  );
  if (result === "ok") return json({ ok: true });
  if (result === "underage") return fail("underage", 403);
  if (result === "no_content") return fail("no_content", 503);
  return fail("invalid", 400);
}
