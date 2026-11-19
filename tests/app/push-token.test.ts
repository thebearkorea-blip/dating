import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../../src/db/schema/index.js";
import { deleteAccount } from "../../src/engine/data-deletion.js";
import { sendPushToUser } from "../../src/jobs/push.js";

const { pushSubscriptions, users } = schema;
const db = drizzle(new PGlite(), { schema });
const sendNotification = vi.hoisted(() => vi.fn(async () => ({})));

let currentUser: typeof users.$inferSelect | null = null;
vi.mock("@/auth/index", () => ({ getCurrentUser: async () => currentUser, signOut: async () => {} }));
vi.mock("@/db/client", () => ({ getDb: () => db }));
vi.mock("web-push", () => ({ default: { sendNotification, generateVAPIDKeys: () => ({ publicKey: "p", privateKey: "k" }) } }));

const V1 = "../../src/app/api/app/v1";
const THIS_YEAR = new Date().getUTCFullYear();
const T1 = "ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]";
const T2 = "ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]";
const payload = { title: "ヨヌ", body: "hi", url: "/chat", relId: "rel-1", tag: "rel-rel-1" };

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "drizzle" });
});
beforeEach(async () => {
  await db.delete(pushSubscriptions);
  currentUser = null;
  sendNotification.mockClear();
  process.env.VAPID_PUBLIC_KEY = "pub";
  process.env.VAPID_PRIVATE_KEY = "priv";
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.VAPID_PUBLIC_KEY;
  delete process.env.VAPID_PRIVATE_KEY;
});

async function mkUser(extra: Partial<typeof users.$inferInsert> = {}) {
  const [u] = await db.insert(users).values({ displayName: "t", city: "tokyo", tz: "Asia/Tokyo", birthYear: THIS_YEAR - 30, ageBand: "18+", ...extra }).returning();
  return u!;
}
const req = (method: string, body?: unknown) =>
  new Request("http://x/api/app/v1/push-token", { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const tokens = async () => (await db.select().from(pushSubscriptions)).map((r) => [r.endpoint, r.userId, r.kind]);

describe("push-token API", () => {
  it("등록: expo 행 저장, 같은 토큰 재등록은 중복 없음", async () => {
    const u = await mkUser();
    currentUser = u;
    const { POST } = await import(`${V1}/push-token/route.js`);
    expect((await POST(req("POST", { token: T1 }))).status).toBe(200);
    expect((await POST(req("POST", { token: T1 }))).status).toBe(200);
    expect(await tokens()).toEqual([[T1, u.id, "expo"]]);
  });

  it("다른 사용자가 같은 토큰 등록: 그 사용자로 이전", async () => {
    const a = await mkUser();
    const b = await mkUser();
    const { POST } = await import(`${V1}/push-token/route.js`);
    currentUser = a;
    await POST(req("POST", { token: T1 }));
    currentUser = b;
    await POST(req("POST", { token: T1 }));
    expect(await tokens()).toEqual([[T1, b.id, "expo"]]);
  });

  it("형식이 틀리면 400, 저장 없음", async () => {
    currentUser = await mkUser();
    const { POST, DELETE } = await import(`${V1}/push-token/route.js`);
    for (const bad of [{}, { token: 1 }, { token: "abc" }, { token: "ExponentPushToken[]" }, { token: "ExponentPushToken[a b]" }]) {
      expect((await POST(req("POST", bad))).status).toBe(400);
      expect((await DELETE(req("DELETE", bad))).status).toBe(400);
    }
    expect((await POST(new Request("http://x", { method: "POST", body: "nope" }))).status).toBe(400);
    expect(await tokens()).toEqual([]);
  });

  it("삭제: 본인 토큰만 지운다", async () => {
    const a = await mkUser();
    const b = await mkUser();
    const { POST, DELETE } = await import(`${V1}/push-token/route.js`);
    currentUser = a;
    await POST(req("POST", { token: T1 }));
    currentUser = b;
    await POST(req("POST", { token: T2 }));
    expect((await DELETE(req("DELETE", { token: T1 }))).status).toBe(200);
    expect(await tokens()).toEqual([[T1, a.id, "expo"], [T2, b.id, "expo"]]);
    expect((await DELETE(req("DELETE", { token: T2 }))).status).toBe(200);
    expect(await tokens()).toEqual([[T1, a.id, "expo"]]);
  });

  it("계정 삭제 시 expo 행도 지워진다", async () => {
    const u = await mkUser();
    await db.insert(pushSubscriptions).values({ userId: u.id, kind: "expo", endpoint: T1 });
    await deleteAccount(db, u.id);
    expect(await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, u.id))).toEqual([]);
  });
});

describe("sendPushToUser 발송 분기", () => {
  const expoResponse = (data: unknown[]) => vi.fn(async () => new Response(JSON.stringify({ data }), { status: 200 }));

  it("web 행만: 기존처럼 web push, Expo API 호출 없음", async () => {
    const u = await mkUser();
    await db.insert(pushSubscriptions).values({ userId: u.id, endpoint: "https://w/1", p256dh: "p", auth: "a" });
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(await sendPushToUser(db as never, u.id, payload)).toBe(1);
    expect(sendNotification).toHaveBeenCalledTimes(1);
    expect(f).not.toHaveBeenCalled();
  });

  it("web 만료(410)는 행을 지운다", async () => {
    const u = await mkUser();
    await db.insert(pushSubscriptions).values({ userId: u.id, endpoint: "https://w/1", p256dh: "p", auth: "a" });
    sendNotification.mockRejectedValueOnce({ statusCode: 410 });
    expect(await sendPushToUser(db as never, u.id, payload)).toBe(0);
    expect(await tokens()).toEqual([]);
  });

  it("expo+web 둘 다: expo만 보내고 web은 보내지 않는다. 페이로드 확인", async () => {
    const u = await mkUser();
    await db.insert(pushSubscriptions).values([
      { userId: u.id, endpoint: "https://w/1", p256dh: "p", auth: "a" },
      { userId: u.id, kind: "expo", endpoint: T1 },
    ]);
    const f = expoResponse([{ status: "ok", id: "x" }]);
    vi.stubGlobal("fetch", f);
    expect(await sendPushToUser(db as never, u.id, payload)).toBe(1);
    expect(sendNotification).not.toHaveBeenCalled();
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://exp.host/--/api/v2/push/send");
    expect(JSON.parse(init.body as string)).toEqual([{ to: T1, title: "ヨヌ", body: "hi", sound: "default", data: { url: "/chat", relId: "rel-1" } }]);
  });

  it("VAPID 키가 없어도 expo는 발송", async () => {
    delete process.env.VAPID_PUBLIC_KEY;
    const u = await mkUser();
    await db.insert(pushSubscriptions).values({ userId: u.id, kind: "expo", endpoint: T1 });
    vi.stubGlobal("fetch", expoResponse([{ status: "ok" }]));
    expect(await sendPushToUser(db as never, u.id, payload)).toBe(1);
  });

  it("DeviceNotRegistered 토큰만 지운다", async () => {
    const u = await mkUser();
    await db.insert(pushSubscriptions).values([
      { userId: u.id, kind: "expo", endpoint: T1 },
      { userId: u.id, kind: "expo", endpoint: T2 },
    ]);
    vi.stubGlobal("fetch", expoResponse([{ status: "error", message: "x", details: { error: "DeviceNotRegistered" } }, { status: "ok" }]));
    expect(await sendPushToUser(db as never, u.id, payload)).toBe(1);
    expect((await tokens()).map((r) => r[0])).toEqual([T2]);
  });

  it("Expo API 실패(네트워크·5xx): 던지지 않고 0, 행 유지", async () => {
    const u = await mkUser();
    await db.insert(pushSubscriptions).values({ userId: u.id, kind: "expo", endpoint: T1 });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("net"); }));
    expect(await sendPushToUser(db as never, u.id, payload)).toBe(0);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("err", { status: 503 })));
    expect(await sendPushToUser(db as never, u.id, payload)).toBe(0);
    expect(await tokens()).toEqual([[T1, u.id, "expo"]]);
  });
});
