/**
 * 디자인 토큰 — 색·간격·모서리·글자는 이 파일만 고치면 앱 전체가 바뀐다.
 * 출처: Claude Design 시안 v0.1 일본판, 벚꽃색 확정(2026-11-19 사용자).
 */

export interface Colors {
  bg: string;
  surface: string;
  surface2: string;
  ink: string;
  inkSub: string;
  accent: string;
  onAccent: string;
  /** 이니셜 아바타 배경·글자 */
  avatar: string;
  onAvatar: string;
  /** 대화방 배경 */
  chat: string;
  /** 날짜 알약 */
  chatPill: string;
  bubbleMe: string;
  onBubbleMe: string;
  bubbleHim: string;
  onBubbleHim: string;
  /** 앱이 직접 말하는 안내 상자 */
  notice: string;
  onNotice: string;
  noticeLine: string;
  line: string;
  danger: string;
  scrim: string;
}

export const light: Colors = {
  bg: "#fdf6f6",
  surface: "#ffffff",
  surface2: "#f5e8ea",
  ink: "#2e2226",
  inkSub: "#6e5a5f",
  accent: "#a83a5e",
  onAccent: "#ffffff",
  avatar: "#f7cfd8",
  onAvatar: "#8a2f4d",
  chat: "#f6e3e6",
  chatPill: "#e9cdd3",
  bubbleMe: "#f2b3c4",
  onBubbleMe: "#3a1522",
  bubbleHim: "#ffffff",
  onBubbleHim: "#2e2226",
  notice: "#e9efe2",
  onNotice: "#2f4227",
  noticeLine: "#cfdcc3",
  line: "#ecd9dc",
  danger: "#a3312b",
  scrim: "rgba(20,16,14,.42)",
};

export const dark: Colors = {
  bg: "#1a1416",
  surface: "#251c1f",
  surface2: "#30262a",
  ink: "#f6eef0",
  inkSub: "#c2b0b5",
  accent: "#f0a3b8",
  onAccent: "#3a1220",
  avatar: "#4a2a35",
  onAvatar: "#f6c6d3",
  chat: "#120d0f",
  chatPill: "#3a2c31",
  bubbleMe: "#8f3a56",
  onBubbleMe: "#ffffff",
  bubbleHim: "#2d2327",
  onBubbleHim: "#f6eef0",
  notice: "#1f2a1c",
  onNotice: "#d3e4c8",
  noticeLine: "#34452e",
  line: "#3d3035",
  danger: "#f0a29b",
  scrim: "rgba(0,0,0,.6)",
};

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32 } as const;

export const radius = { bubble: 20, tail: 8, card: 14, field: 12 } as const;

export const fonts = {
  sans: "Hiragino Sans",
  /** 편지용 */
  mincho: "Hiragino Mincho ProN",
} as const;

export type TextVariant = "largeTitle" | "title" | "headline" | "bubble" | "body" | "footnote" | "meta";

/** size / lineHeight */
export const typography: Record<TextVariant, { fontSize: number; lineHeight: number }> = {
  largeTitle: { fontSize: 28, lineHeight: 36 },
  title: { fontSize: 20, lineHeight: 28 },
  headline: { fontSize: 17, lineHeight: 24 },
  bubble: { fontSize: 16, lineHeight: 23 },
  body: { fontSize: 15, lineHeight: 24 },
  footnote: { fontSize: 13, lineHeight: 18 },
  meta: { fontSize: 11, lineHeight: 14 },
};
