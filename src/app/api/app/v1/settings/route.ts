import { CITIES } from "@/app/onboarding/cities";
import { validIanaTz } from "@/app/settings/tz";
import { now as clockNow } from "@/clock";
import { getDb } from "@/db/client";
import { loadAppSettings, saveProfileCore, saveSettingsCore, validPushMax, validWindow } from "@/engine/app-core";
import { appAuth, fail, json, readJson } from "../_lib";

export const dynamic = "force-dynamic";

export async function GET() {
  const a = await appAuth({ needRel: true });
  if ("res" in a) return a.res;
  const body = await loadAppSettings(getDb(), a.user.id, clockNow());
  return body ? json(body) : fail("not_found", 404);
}

/** body(모두 선택): {displayName, city, timezone, pushWindow:{start,end}, pushMax}. 값이 있는데 잘못되면 400, 아무것도 저장하지 않는다. */
export async function PATCH(req: Request) {
  const a = await appAuth({ needRel: true });
  if ("res" in a) return a.res;
  const b = await readJson(req);
  if (!b) return fail("invalid", 400);
  const w = b.pushWindow as { start?: unknown; end?: unknown } | undefined;
  if (
    (b.displayName !== undefined && (typeof b.displayName !== "string" || !b.displayName.trim())) ||
    (b.city !== undefined && !CITIES.some((c) => c.id === b.city)) ||
    (b.timezone !== undefined && !validIanaTz(b.timezone)) ||
    (b.pushWindow !== undefined && (!w || typeof w !== "object" || !validWindow(w.start, w.end))) ||
    (b.pushMax !== undefined && !validPushMax(b.pushMax))
  ) {
    return fail("invalid", 400);
  }
  const db = getDb();
  await saveProfileCore(db, a.user, { name: b.displayName, city: b.city, tz: b.timezone, tzAlone: b.timezone !== undefined });
  await saveSettingsCore(db, a.user.id, { start: w?.start, end: w?.end, max: b.pushMax });
  const body = await loadAppSettings(db, a.user.id, clockNow());
  return body ? json(body) : fail("not_found", 404);
}
