// Web Push(VAPID) + Expo 푸시(iOS 앱) 발송. 사용자에게 expo 행이 있으면 expo만 보낸다(중복 알림 방지). VAPID 키(.env.local)가 없으면 아무것도 하지 않는다. 키·구독 값은 로그에 남기지 않는다.
import { eq } from "drizzle-orm";
import * as wp from "web-push";
import type { Db } from "../db/client";
import { pushSubscriptions } from "../db/schema/index";

// CJS 패키지: 실행 환경(tsx·vitest·webpack)에 따라 default 유무가 다르다.
const webpush: typeof wp = (wp as unknown as { default?: typeof wp }).default ?? wp;

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  /** 같은 관계의 알림은 sw.js가 tag로 하나로 묶는다. */
  relId?: string;
  tag?: string;
}
export type PushSender = (db: Db, userId: string, payload: PushPayload) => Promise<number>;

export function generateVapidKeys(): { publicKey: string; privateKey: string } {
  return webpush.generateVAPIDKeys();
}

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

/** Expo 푸시 발송. 성공(ticket ok) 건수를 돌려준다. DeviceNotRegistered 토큰 행은 지운다. 어떤 실패도 던지지 않는다. */
async function sendExpo(db: Db, rows: { id: string; endpoint: string }[], payload: PushPayload): Promise<number> {
  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify(
        rows.map((r) => ({ to: r.endpoint, title: payload.title, body: payload.body, sound: "default", data: { url: payload.url, relId: payload.relId ?? null } })),
      ),
    });
    if (!res.ok) return 0;
    const tickets = ((await res.json()) as { data?: { status?: string; details?: { error?: string } }[] }).data ?? [];
    let ok = 0;
    for (let i = 0; i < rows.length; i++) {
      const t = tickets[i];
      if (t?.status === "ok") ok++;
      else if (t?.details?.error === "DeviceNotRegistered") await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, rows[i]!.id));
    }
    return ok;
  } catch {
    return 0;
  }
}

/** 사용자의 구독에 보낸다. expo 행이 있으면 expo만, 없으면 web(VAPID). 성공 건수를 돌려준다. 만료(web 404/410, expo DeviceNotRegistered) 행은 지운다. */
export const sendPushToUser: PushSender = async (db, userId, payload) => {
  const all = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  const expo = all.filter((s) => s.kind === "expo");
  if (expo.length) return sendExpo(db, expo, payload);
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return 0;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@localhost.invalid";
  let ok = 0;
  for (const s of all) {
    if (!s.p256dh || !s.auth) continue;
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { vapidDetails: { subject, publicKey: pub, privateKey: priv }, TTL: 3600 },
      );
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id));
    }
  }
  return ok;
};
