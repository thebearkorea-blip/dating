import { env } from "@/env";
import { s } from "@/strings";

const ko = env.lang === "ko";

/** 午前6:17 형식(기기 시간대). */
export function clock(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h < 12 ? (ko ? "오전" : "午前") : ko ? "오후" : "午後"}${h12}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function sameDay(a: string, b: string): boolean {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

function dayDiff(iso: string, now: Date): number {
  const d = new Date(iso);
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

const WEEK = ko ? ["일", "월", "화", "수", "목", "금", "토"] : ["日", "月", "火", "水", "木", "金", "土"];

/** 날짜 구분 알약: 今日 / 昨日 / 12月1日(火) */
export function dayLabel(iso: string, now = new Date()): string {
  const diff = dayDiff(iso, now);
  if (diff === 0) return s.room.today;
  if (diff === 1) return s.room.yesterday;
  const d = new Date(iso);
  return ko ? `${d.getMonth() + 1}월 ${d.getDate()}일(${WEEK[d.getDay()]})` : `${d.getMonth() + 1}月${d.getDate()}日(${WEEK[d.getDay()]})`;
}

/** 대화 목록 시각: 오늘=시각, 어제=昨日, 그 외=M/D */
export function listTime(iso: string, now = new Date()): string {
  const diff = dayDiff(iso, now);
  if (diff === 0) return clock(iso);
  if (diff === 1) return s.room.yesterday;
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** 설정의 종료·갱신일 */
export function dateText(iso: string): string {
  const d = new Date(iso);
  return ko ? `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일` : `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}
