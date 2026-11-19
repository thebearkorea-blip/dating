/**
 * 디자인 토큰 — 색·간격·모서리·글자는 이 파일만 고치면 앱 전체가 바뀐다.
 * 출처: Claude Design 시안 v0.1 일본판(2026-11-19). 색은 사용자가 조정 중.
 */

export interface Colors {
  bg: string;
  surface: string;
  surface2: string;
  ink: string;
  inkSub: string;
  accent: string;
  onAccent: string;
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
  bg: "#f4f1ec",
  surface: "#fffdf9",
  surface2: "#ebe6de",
  ink: "#26221f",
  inkSub: "#6b645d",
  accent: "#7a4453",
  onAccent: "#ffffff",
  chat: "#e9e4db",
  chatPill: "#d9d2c6",
  bubbleMe: "#ecd5da",
  onBubbleMe: "#2b1a1f",
  bubbleHim: "#fffdf9",
  onBubbleHim: "#26221f",
  notice: "#e4ebef",
  onNotice: "#213546",
  noticeLine: "#cbd7df",
  line: "#ddd5c9",
  danger: "#a3312b",
  scrim: "rgba(20,16,14,.42)",
};

export const dark: Colors = {
  bg: "#161412",
  surface: "#211e1b",
  surface2: "#2c2825",
  ink: "#f1ece5",
  inkSub: "#b3aba1",
  accent: "#d9a3b0",
  onAccent: "#2a151b",
  chat: "#0f0d0c",
  chatPill: "#2c2825",
  bubbleMe: "#6d3c4a",
  onBubbleMe: "#ffffff",
  bubbleHim: "#2a2623",
  // 아래는 시안에서 못 읽은 값 — 임시(대비 4.5:1 이상으로 계산). 시안 확인 뒤 교체.
  onBubbleHim: "#f1ece5", // 임시
  notice: "#1d2a33", // 임시
  onNotice: "#d6e4ef", // 임시
  noticeLine: "#34464f", // 임시
  line: "#3a3531", // 임시
  danger: "#f08c84", // 임시
  scrim: "rgba(0,0,0,.6)", // 임시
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
