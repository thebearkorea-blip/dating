import type { CityId } from "@/api/types";

/** 서버가 받는 도시 id(src/app/onboarding/cities.ts 와 같은 값). 표시 이름은 일본어. */
export const CITIES: { id: CityId; label: string; tz: string }[] = [
  { id: "seoul", label: "ソウル", tz: "Asia/Seoul" },
  { id: "tokyo", label: "東京", tz: "Asia/Tokyo" },
  { id: "london", label: "ロンドン", tz: "Europe/London" },
  { id: "new_york", label: "ニューヨーク", tz: "America/New_York" },
  { id: "los_angeles", label: "ロサンゼルス", tz: "America/Los_Angeles" },
  { id: "sydney", label: "シドニー", tz: "Australia/Sydney" },
  { id: "other", label: "その他", tz: "UTC" },
];

export function deviceTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Tokyo";
  } catch {
    return "Asia/Tokyo";
  }
}

/** 기기 시간대에 맞는 도시. 없으면 tokyo. */
export function defaultCity(tz: string): CityId {
  const hit = CITIES.find((c) => c.id !== "other" && c.tz === tz);
  if (hit) return hit.id;
  return tz.startsWith("Australia/") ? "sydney" : "tokyo";
}
