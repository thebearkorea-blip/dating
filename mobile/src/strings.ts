import { env } from "@/env";
import { s as ja } from "./strings.ja";
import { s as ko, type Widen } from "./strings.ko";

/** 화면이 쓰는 문구. 기본 ja, EXPO_PUBLIC_LANG=ko 일 때만 ko(운영자 확인용). */
export const s: Widen<typeof ja> = env.lang === "ko" ? ko : ja;
