import Constants from "expo-constants";

/** EXPO_PUBLIC_* 은 빌드 때 번들에 박힌다. */
export const env = {
  /** 1 이면 서버 없이 가짜 데이터로 전 화면이 돈다(시뮬레이터 확인용). */
  mock: process.env.EXPO_PUBLIC_MOCK === "1",
  /** ko 이면 UI 문구를 한국어로(운영자 확인용 개발 스위치). 기본 ja. */
  lang: process.env.EXPO_PUBLIC_LANG === "ko" ? "ko" : "ja",
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "",
  clerkKey: process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "",
  appVersion: Constants.expoConfig?.version ?? "0.0.0",
};

/** a < b 이면 음수. "1.2.3" 형식만. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}
