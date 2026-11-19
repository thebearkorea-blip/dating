import { useEffect } from "react";
import { router } from "expo-router";
import { env } from "@/env";

/** 캡처용 자동 순회(EXPO_PUBLIC_MOCK_TOUR=1). 화면 쪽은 onTour 로 신호만 받는다. */
export type TourEvent = "menuOpen" | "menuClose" | "scrollEnd";

const listeners = new Set<(e: TourEvent) => void>();

export function onTour(fn: (e: TourEvent) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

const emit = (e: TourEvent) => listeners.forEach((fn) => fn(e));

/** [초, 동작]. 앱 시작 = Gate 가 Stack 을 마운트한 시점. */
const SCHEDULE: [number, () => void][] = [
  [0, () => router.navigate("/")],
  [8, () => router.push("/room")],
  [16, () => emit("menuOpen")],
  [24, () => { emit("menuClose"); router.navigate("/him"); }],
  [32, () => router.navigate("/memories")],
  [40, () => router.navigate("/settings")],
  [48, () => emit("scrollEnd")],
  [56, () => router.push("/delete-account")],
  [64, () => router.navigate("/")],
];

export function Tour() {
  useEffect(() => {
    if (!env.mockTour) return;
    const timers = SCHEDULE.map(([sec, fn]) => setTimeout(fn, sec * 1000));
    return () => timers.forEach(clearTimeout);
  }, []);
  return null;
}
