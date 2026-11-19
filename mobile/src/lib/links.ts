import { Linking } from "react-native";
import { env } from "@/env";

/** 법적·안내 페이지는 웹 페이지를 연다(서버 기준 URL). 기준 URL 이 없는 mock 에서는 아무 일도 없다. */
export const PAGES = { terms: "/legal/terms", privacy: "/privacy", tokushoho: "/legal/tokushoho", safety: "/safety", support: "/support" } as const;

export function openPage(path: (typeof PAGES)[keyof typeof PAGES]) {
  if (!env.apiUrl) return;
  void Linking.openURL(env.apiUrl.replace(/\/$/, "") + path);
}
