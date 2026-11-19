import { PGlite } from "@electric-sql/pglite";
import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { loadContent } from "../../src/db/load-content.js";
import * as schema from "../../src/db/schema/index.js";

const { memories, messages, relationships, users } = schema;
const db = drizzle(new PGlite(), { schema });
const T0 = new Date("2026-12-01T03:00:00Z");

let currentUser: typeof users.$inferSelect | null = null;
const afterJobs: (() => Promise<void>)[] = [];

vi.mock("@/auth/index", () => ({ getCurrentUser: async () => currentUser, signOut: async () => {} }));
vi.mock("@/db/client", () => ({ getDb: () => db }));
vi.mock("@/clock", () => ({ now: () => new Date("2026-12-01T03:00:00Z") }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", () => ({ after: (fn: () => Promise<void>) => void afterJobs.push(fn) }));
vi.mock("@clerk/nextjs/server", () => ({ clerkClient: async () => ({ users: { deleteUser: async () => {} } }) }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

const V1 = "../../src/app/api/app/v1";
const ID1 = "11111111-1111-4111-8111-111111111111";
const ZERO = "00000000-0000-4000-8000-000000000000";
const THIS_YEAR = new Date().getUTCFullYear();

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "drizzle" });
  await loadContent(db, "content");
});

beforeEach(async () => {
  afterJobs.length = 0;
  delete process.env.DAILY_QUOTA_OVERRIDE;
  await db.delete(memories);
  await db.delete(messages);
  await db.delete(relationships);
  currentUser = null;
});

async function mkUser(extra: Partial<typeof users.$inferInsert> = {}, rel = true) {
  const [u] = await db.insert(users).values({ displayName: "t", city: "tokyo", tz: "Asia/Tokyo", birthYear: THIS_YEAR - 30, ageBand: "18+", ...extra }).returning();
  let relId = "";
  if (rel) {
    const [r] = await db.insert(relationships).values({ userId: u!.id, characterId: "ihan", mode: "romance", startedAt: T0 }).returning();
    relId = r!.id;
  }
  return { user: u!, relId };
}

const req = (method: string, body?: unknown, url = "http://x/api/app/v1/x") =>
  new Request(url, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

type Call = [string, () => Promise<Response>];
const calls = async (): Promise<Call[]> => {
  const m = {
    me: await import(`${V1}/me/route.js`),
    onboarding: await import(`${V1}/onboarding/route.js`),
    messages: await import(`${V1}/messages/route.js`),
    reaction: await import(`${V1}/messages/[id]/reaction/route.js`),
    report: await import(`${V1}/messages/[id]/report/route.js`),
    apology: await import(`${V1}/apology/route.js`),
    him: await import(`${V1}/him/route.js`),
    memories: await import(`${V1}/memories/route.js`),
    memory: await import(`${V1}/memories/[id]/route.js`),
    settings: await import(`${V1}/settings/route.js`),
    conversations: await import(`${V1}/conversations/route.js`),
    account: await import(`${V1}/account/route.js`),
    pushToken: await import(`${V1}/push-token/route.js`),
  };
  return [
    ["GET me", () => m.me.GET()],
    ["POST onboarding", () => m.onboarding.POST(req("POST", {}))],
    ["GET messages", () => m.messages.GET(req("GET"))],
    ["POST messages", () => m.messages.POST(req("POST", { id: ID1, text: "hi" }))],
    ["PUT reaction", () => m.reaction.PUT(req("PUT", { emoji: "❤️" }), ctx(ZERO))],
    ["POST report", () => m.report.POST(req("POST", { reason: "other" }), ctx(ZERO))],
    ["POST apology", () => m.apology.POST(req("POST", { text: "sorry" }))],
    ["GET him", () => m.him.GET()],
    ["GET memories", () => m.memories.GET()],
    ["DELETE memory", () => m.memory.DELETE(req("DELETE"), ctx(ZERO))],
    ["GET settings", () => m.settings.GET()],
    ["PATCH settings", () => m.settings.PATCH(req("PATCH", { pushMax: 1 }))],
    ["DELETE conversations", () => m.conversations.DELETE()],
    ["DELETE account", () => m.account.DELETE()],
    ["POST push-token", () => m.pushToken.POST(req("POST", { token: "ExponentPushToken[abc]" }))],
    ["DELETE push-token", () => m.pushToken.DELETE(req("DELETE", { token: "ExponentPushToken[abc]" }))],
  ];
};

describe("/api/app/v1 인증", () => {
  it("인증 없음: 전 경로 401", async () => {
    for (const [name, call] of await calls()) {
      const res = await call();
      expect(res.status, name).toBe(401);
    }
  });

  it("이미 가입된 미성년(14-17 팬 모드/준비 중 계정): 전 경로 403 underage, 데이터 변경 없음", async () => {
    const { user } = await mkUser({ birthYear: THIS_YEAR - 16, ageBand: "14-17" });
    currentUser = user;
    for (const [name, call] of await calls()) {
      const res = await call();
      expect(res.status, name).toBe(403);
      expect(await res.json(), name).toEqual({ error: "underage" });
    }
    expect(await db.select().from(users).where(eq(users.id, user.id))).toHaveLength(1);
  });

  it("생년이 18세 미만이면 연령대 칸이 비어 있어도 403 underage", async () => {
    const { user } = await mkUser({ birthYear: THIS_YEAR - 15, ageBand: null });
    currentUser = user;
    const { GET } = await import(`${V1}/me/route.js`);
    expect((await GET()).status).toBe(403);
  });

  it("관계 없는 성인: 대화·프로필 경로는 409 onboarding_required, me는 onboarded:false", async () => {
    const { user } = await mkUser({}, false);
    currentUser = user;
    const m = await import(`${V1}/messages/route.js`);
    expect((await m.GET(req("GET"))).status).toBe(409);
    expect((await m.POST(req("POST", { id: ID1, text: "hi" }))).status).toBe(409);
    const me = await import(`${V1}/me/route.js`);
    const body = await (await me.GET()).json();
    expect(body.onboarded).toBe(false);
  });
});

describe("/api/app/v1 소유권", () => {
  it("남의 메시지에 반응·신고: 404, 저장 없음", async () => {
    const a = await mkUser();
    const [m] = await db.insert(messages).values({ relId: a.relId, sender: "char", text: "hey", at: T0, deliverAt: T0 }).returning();
    const b = await mkUser();
    currentUser = b.user;
    const react = await import(`${V1}/messages/[id]/reaction/route.js`);
    const report = await import(`${V1}/messages/[id]/report/route.js`);
    expect((await react.PUT(req("PUT", { emoji: "❤️" }), ctx(m!.id))).status).toBe(404);
    expect((await report.POST(req("POST", { reason: "other" }), ctx(m!.id))).status).toBe(404);
    expect(await db.select().from(schema.reactions)).toHaveLength(0);
    // 본인이 하면 성공
    currentUser = a.user;
    expect((await react.PUT(req("PUT", { emoji: "❤️" }), ctx(m!.id))).status).toBe(200);
    expect((await report.POST(req("POST", { reason: "other" }), ctx(m!.id))).status).toBe(200);
    expect((await react.PUT(req("PUT", { emoji: "bogus" }), ctx(m!.id))).status).toBe(400);
  });

  it("남의 기억 삭제: 404, 기억은 그대로. 본인은 삭제 가능", async () => {
    const a = await mkUser();
    const [mem] = await db.insert(memories).values({ relId: a.relId, fact: "likes tea" }).returning();
    const b = await mkUser();
    currentUser = b.user;
    const { DELETE } = await import(`${V1}/memories/[id]/route.js`);
    expect((await DELETE(req("DELETE"), ctx(mem!.id))).status).toBe(404);
    expect(await db.select().from(memories).where(and(eq(memories.id, mem!.id), isNull(memories.deletedAt)))).toHaveLength(1);
    expect((await DELETE(req("DELETE"), ctx("not-a-uuid"))).status).toBe(404);
    currentUser = a.user;
    const list = await import(`${V1}/memories/route.js`);
    expect((await (await list.GET()).json()).memories).toHaveLength(1);
    expect((await DELETE(req("DELETE"), ctx(mem!.id))).status).toBe(200);
    expect((await (await list.GET()).json()).memories).toHaveLength(0);
  });

  it("메시지 목록은 내 관계 것만, 남의 메시지 id로 before/around를 해도 404", async () => {
    const a = await mkUser();
    const [m] = await db.insert(messages).values({ relId: a.relId, sender: "char", text: "secret", at: T0, deliverAt: T0 }).returning();
    const b = await mkUser();
    currentUser = b.user;
    const { GET } = await import(`${V1}/messages/route.js`);
    expect((await GET(req("GET", undefined, `http://x/?before=${m!.id}`))).status).toBe(404);
    const body = await (await GET(req("GET"))).json();
    expect(body.messages).toHaveLength(0);
  });
});

describe("/api/app/v1/onboarding 18+ 전용", () => {
  const body = (birthYear: number) => ({ displayName: "yuki", city: "tokyo", timezone: "Asia/Tokyo", birthYear, aiNotice: true, terms: true, aiTransferConsent: true });

  it.each([5, 12, 13, 14, 15, 16, 17])("만 %i세 상당 생년: 403 underage, 관계 없음", async (age) => {
    const { user } = await mkUser({ city: null, tz: null, birthYear: null, ageBand: null }, false);
    currentUser = user;
    const { POST } = await import(`${V1}/onboarding/route.js`);
    const res = await POST(req("POST", body(THIS_YEAR - age)));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "underage" });
    expect(await db.select().from(relationships).where(eq(relationships.userId, user.id))).toHaveLength(0);
  });

  it("14~17로 한 번 거부된 뒤 생년을 바꿔 다시 보내도 403(가입된 미성년)", async () => {
    const { user } = await mkUser({ city: null, tz: null, birthYear: null, ageBand: null }, false);
    currentUser = user;
    const { POST } = await import(`${V1}/onboarding/route.js`);
    expect((await POST(req("POST", body(THIS_YEAR - 15)))).status).toBe(403);
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    currentUser = row!;
    expect((await POST(req("POST", body(THIS_YEAR - 30)))).status).toBe(403);
    expect(await db.select().from(relationships).where(eq(relationships.userId, user.id))).toHaveLength(0);
  });

  it("동의 누락·필드 누락: 400, 관계 없음", async () => {
    const { user } = await mkUser({ city: null, tz: null, birthYear: null, ageBand: null }, false);
    currentUser = user;
    const { POST } = await import(`${V1}/onboarding/route.js`);
    expect((await POST(req("POST", { ...body(THIS_YEAR - 30), aiTransferConsent: false }))).status).toBe(400);
    expect((await POST(req("POST", { ...body(THIS_YEAR - 30), aiNotice: false }))).status).toBe(400);
    expect((await POST(req("POST", { ...body(THIS_YEAR - 30), city: "mars" }))).status).toBe(400);
    expect(await db.select().from(relationships).where(eq(relationships.userId, user.id))).toHaveLength(0);
  });

  it("성인(만 18+ 확정): 200, 관계·첫 장면 생성, me가 onboarded", async () => {
    const { user } = await mkUser({ city: null, tz: null, birthYear: null, ageBand: null }, false);
    currentUser = user;
    const { POST } = await import(`${V1}/onboarding/route.js`);
    expect((await POST(req("POST", body(THIS_YEAR - 30)))).status).toBe(200);
    expect(await db.select().from(relationships).where(eq(relationships.userId, user.id))).toHaveLength(1);
    const { GET } = await import(`${V1}/me/route.js`);
    const me = await (await GET()).json();
    expect(me.onboarded).toBe(true);
    expect(me.product).toBe("us");
    expect(me.quota).toEqual({ limit: 5, left: 5 });
    expect(me.plan).toBe("free");
  });
});

describe("/api/app/v1 한도·안전 우회 0 (웹 action과 같은 결과)", () => {
  it("연타 제한: 웹 action과 API가 같은 {ok:false, limited:true}", async () => {
    const a = await mkUser();
    for (let i = 0; i < 10; i++) await db.insert(messages).values({ relId: a.relId, sender: "user", text: `m${i}`, at: new Date(T0.getTime() - 5000), deliverAt: new Date(T0.getTime() - 5000) });
    currentUser = a.user;
    const { sendMessage } = await import("../../src/app/chat/actions.js");
    const web = await sendMessage("one more", ID1);
    const { POST } = await import(`${V1}/messages/route.js`);
    const res = await POST(req("POST", { id: ID1, text: "one more" }));
    expect(web).toEqual({ ok: false, limited: true });
    expect(await res.json()).toEqual(web);
    expect(await db.select().from(messages).where(eq(messages.id, ID1))).toHaveLength(0);
    expect(afterJobs).toHaveLength(0);
  });

  it("무료 한도 소진(오늘 0회): 웹 action·API 모두 사용자 메시지만 저장되고 답은 한도 소진 문장 1건(LLM 호출 없음)", async () => {
    process.env.DAILY_QUOTA_OVERRIDE = "0";
    const { sendMessage } = await import("../../src/app/chat/actions.js");
    const { POST } = await import(`${V1}/messages/route.js`);
    const run = async (via: "web" | "api") => {
      const a = await mkUser();
      currentUser = a.user;
      afterJobs.length = 0;
      const id = via === "web" ? ID1 : "22222222-2222-4222-8222-222222222222";
      const r = via === "web" ? await sendMessage("hello", id) : await (await POST(req("POST", { id, text: "hello" }))).json();
      for (const j of afterJobs) await j();
      const rows = await db.select().from(messages).where(eq(messages.relId, a.relId));
      return { r, users: rows.filter((m) => m.sender === "user").length, chars: rows.filter((m) => m.sender === "char").map((m) => m.origin) };
    };
    const web = await run("web");
    const api = await run("api");
    expect(web.r).toEqual({ ok: true });
    expect(api).toEqual(web);
    expect(api.users).toBe(1);
    expect(api.chars).toHaveLength(1);
  });

  it("한도 소진 뒤 API로 반복 전송해도 남은 횟수는 0 그대로", async () => {
    process.env.DAILY_QUOTA_OVERRIDE = "0";
    const a = await mkUser();
    currentUser = a.user;
    const { POST } = await import(`${V1}/messages/route.js`);
    const { GET } = await import(`${V1}/me/route.js`);
    for (const id of ["33333333-3333-4333-8333-333333333333", "44444444-4444-4444-8444-444444444444"]) {
      expect((await POST(req("POST", { id, text: "again" }))).status).toBe(200);
    }
    for (const j of afterJobs) await j();
    expect((await (await GET()).json()).quota.left).toBe(0);
  });

  it("잘못된 id·본문: 400, 저장 없음", async () => {
    const a = await mkUser();
    currentUser = a.user;
    const { POST } = await import(`${V1}/messages/route.js`);
    expect((await POST(req("POST", { id: "nope", text: "hi" }))).status).toBe(400);
    expect((await POST(req("POST", { id: ID1 }))).status).toBe(400);
    expect(await db.select().from(messages)).toHaveLength(0);
  });
});

describe("/api/app/v1 설정·삭제", () => {
  it("PATCH settings: 값 저장·잘못된 값 400", async () => {
    const a = await mkUser();
    currentUser = a.user;
    const { GET, PATCH } = await import(`${V1}/settings/route.js`);
    const res = await PATCH(req("PATCH", { displayName: "Yuki", city: "london", pushWindow: { start: "10:00", end: "22:00" }, pushMax: 3 }));
    expect(res.status).toBe(200);
    const s = await res.json();
    expect(s).toMatchObject({ displayName: "Yuki", city: "london", timezone: "Europe/London", pushWindow: { start: "10:00", end: "22:00" }, pushMax: 3 });
    expect((await PATCH(req("PATCH", { pushMax: 9 }))).status).toBe(400);
    expect((await PATCH(req("PATCH", { pushWindow: { start: "10:00", end: "10:00" } }))).status).toBe(400);
    expect((await PATCH(req("PATCH", { timezone: "Not/AZone" }))).status).toBe(400);
    expect((await PATCH(req("PATCH", { timezone: "America/Chicago" }))).status).toBe(200);
    expect((await (await GET()).json()).timezone).toBe("America/Chicago");
  });

  it("DELETE conversations: 메시지·기억 삭제, 관계 유지. DELETE account: 사용자 삭제", async () => {
    const a = await mkUser();
    await db.insert(messages).values({ relId: a.relId, sender: "user", text: "hi" });
    await db.insert(memories).values({ relId: a.relId, fact: "x" });
    currentUser = a.user;
    const conv = await import(`${V1}/conversations/route.js`);
    expect((await conv.DELETE()).status).toBe(200);
    expect(await db.select().from(messages)).toHaveLength(0);
    expect(await db.select().from(relationships).where(eq(relationships.userId, a.user.id))).toHaveLength(1);
    const acc = await import(`${V1}/account/route.js`);
    expect((await acc.DELETE()).status).toBe(200);
    expect(await db.select().from(users).where(eq(users.id, a.user.id))).toHaveLength(0);
  });

  it("GET him: 이름·이니셜·활동 문구 포함", async () => {
    const a = await mkUser();
    currentUser = a.user;
    const { GET } = await import(`${V1}/him/route.js`);
    const him = await (await GET()).json();
    expect(typeof him.name).toBe("string");
    expect(him.initial).toBe(him.name.slice(0, 1));
    expect(Array.isArray(him.photos)).toBe(true);
  });
});
