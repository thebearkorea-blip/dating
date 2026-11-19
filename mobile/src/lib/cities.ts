import type { CityId } from "@/api/types";
import { env } from "@/env";

const ko = env.lang === "ko";

/** 서버가 받는 도시 id(src/app/onboarding/cities.ts 와 같은 값). 표시 이름은 일본어. */
export const CITIES: { id: CityId; label: string; tz: string }[] = [
  { id: "seoul", label: ko ? "서울" : "ソウル", tz: "Asia/Seoul" },
  { id: "tokyo", label: ko ? "도쿄" : "東京", tz: "Asia/Tokyo" },
  { id: "london", label: ko ? "런던" : "ロンドン", tz: "Europe/London" },
  { id: "new_york", label: ko ? "뉴욕" : "ニューヨーク", tz: "America/New_York" },
  { id: "los_angeles", label: ko ? "로스앤젤레스" : "ロサンゼルス", tz: "America/Los_Angeles" },
  { id: "sydney", label: ko ? "시드니" : "シドニー", tz: "Australia/Sydney" },
  { id: "other", label: ko ? "기타" : "その他", tz: "UTC" },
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
