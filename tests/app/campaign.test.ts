import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { campaignRows } from "../../src/admin/queries.js";
import { loadContent } from "../../src/db/load-content.js";
import * as schema from "../../src/db/schema/index.js";
import { recordUserMessage } from "../../src/engine/chat.js";
import { recordEvent } from "../../src/engine/events.js";

const { events, messages, relationships, users } = schema;
const db = drizzle(new PGlite(), { schema });
const THIS_YEAR = new Date().getUTCFullYear();

let currentUser: typeof users.$inferSelect | null = null;
let devOnly = true;
const jar = new Map<string, string>();
const setCalls: [string, string, Record<string, unknown>][] = [];

vi.mock("@/auth/index", () => ({ getCurrentUser: async () => currentUser }));
vi.mock("@/db/client", () => ({ getDb: () => db }));
vi.mock("@/dev-only", () => ({ devOnlyEnabled: () => devOnly }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined),
    set: (k: string, v: string, o: Record<string, unknown>) => {
      jar.set(k, v);
      setCalls.push([k, v, o]);
    },
    delete: (k: string) => void jar.delete(k),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

const call = async (code: string) => {
  const { GET } = await import("../../src/app/c/[code]/route.js");
  return GET(new Request(`http://localhost/c/${code}`), { params: Promise.resolve({ code }) });
};
const kindRows = async (kind: string) => db.select().from(events).where(eq(events.kind, kind as never));
const mkUser = async () => {
  const [u] = await db.insert(users).values({ displayName: "t", city: "tokyo", tz: "Asia/Tokyo", birthYear: THIS_YEAR - 30, ageBand: "18+" }).returning();
  return u!;
};

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "drizzle" });
  await loadContent(db, "content");
});
beforeEach(async () => {
  await db.delete(events);
  await db.delete(messages);
  await db.delete(relationships);
  jar.clear();
  setCalls.length = 0;
  currentUser = null;
  devOnly = true;
});

describe("/c/[code] 라우트", () => {
  it("로그아웃: 쿠키 설정 + dev-login 또는 sign-up, 이벤트 user null", async () => {
    let res = await call("ig-1120-reel1");
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/dev-login");
    expect(setCalls[0]).toEqual(["campaign", "ig-1120-reel1", expect.objectContaining({ httpOnly: true, sameSite: "lax", maxAge: 2592000 })]);
    devOnly = false;
    res = await call("yt-1120");
    expect(new URL(res.headers.get("location")!).pathname).toBe("/sign-up");
    expect(jar.get("campaign")).toBe("yt-1120"); // 마지막 클릭이 이긴다
    const rows = await kindRows("campaign_open");
    expect(rows.map((r) => [r.userId, r.meta])).toEqual([
      [null, { code: "ig-1120-reel1" }],
      [null, { code: "yt-1120" }],
    ]);
  });

  it("로그인 + 관계 없음 → /onboarding, 관계 있음 → /chat", async () => {
    const u = await mkUser();
    currentUser = u;
    expect(new URL((await call("a1")).headers.get("location")!).pathname).toBe("/onboarding");
    const [c] = await db.select().from(schema.characters).limit(1);
    await db.insert(relationships).values({ userId: u.id, characterId: c!.id, mode: "romance", startedAt: new Date(), stage: 1, affection: 0 });
    expect(new URL((await call("a1")).headers.get("location")!).pathname).toBe("/chat");
    expect((await kindRows("campaign_open")).every((r) => r.userId === u.id)).toBe(true);
  });

  it("잘못된 코드 → 404, 쿠키·이벤트 없음, 외부 주소로 보내지 않는다", async () => {
    for (const bad of ["UPPER", "-x", "a_b", "a".repeat(41), "//evil.com", "..%2F"]) {
      const res = await call(bad);
      expect(res.status, bad).toBe(404);
    }
    expect(jar.size).toBe(0);
    expect(await kindRows("campaign_open")).toHaveLength(0);
    const ok = await call("a".repeat(40));
    expect(new URL(ok.headers.get("location")!).origin).toBe("http://localhost");
  });
});

describe("온보딩 완료 → campaign_signup", () => {
  it("관계 생성 시 1회 기록하고 쿠키를 지운다. 잘못된 쿠키는 기록 없이 지운다", async () => {
    const { completeOnboarding } = await import("../../src/app/onboarding/actions.js");
    const form = () => {
      const f = new FormData();
      f.set("displayName", "Mina");
      f.set("city", "tokyo");
      f.set("tz", "Asia/Tokyo");
      f.set("birthYear", String(THIS_YEAR - 30));
      f.set("aiNotice", "on");
      f.set("terms", "on");
      return f;
    };
    const u = await mkUser();
    currentUser = u;
    jar.set("campaign", "ig-1120-reel1");
    await expect(completeOnboarding(form())).rejects.toThrow("REDIRECT:/chat");
    expect((await kindRows("campaign_signup")).map((r) => r.meta)).toEqual([{ code: "ig-1120-reel1" }]);
    expect(jar.has("campaign")).toBe(false);
    // 재제출해도 once:"ever"
    jar.set("campaign", "ig-1120-reel1");
    await expect(completeOnboarding(form())).rejects.toThrow("REDIRECT:/chat");
    expect(await kindRows("campaign_signup")).toHaveLength(1);
    // 잘못된 쿠키
    await db.delete(events);
    jar.set("campaign", "BAD CODE");
    await expect(completeOnboarding(form())).rejects.toThrow("REDIRECT:/chat");
    expect(await kindRows("campaign_signup")).toHaveLength(0);
    expect(jar.has("campaign")).toBe(false);
  });

  it("첫 메시지에서만 campaign_first_message를 같은 코드로 기록(1회)", async () => {
    const u = await mkUser();
    const [c] = await db.select().from(schema.characters).limit(1);
    await db.insert(relationships).values({ userId: u.id, characterId: c!.id, mode: "romance", startedAt: new Date(), stage: 1, affection: 0 });
    await recordEvent(db, u.id, "campaign_signup", { once: "ever", meta: { code: "yt-1120" } });
    await recordUserMessage({ db }, u.id, "hi");
    await recordUserMessage({ db }, u.id, "hi again");
    expect((await kindRows("campaign_first_message")).map((r) => r.meta)).toEqual([{ code: "yt-1120" }]);
  });
});

describe("campaignRows 집계", () => {
  it("코드별 열림(행)·가입·첫 메시지(고유 사용자), 30일 밖 제외, 가입 많은 순", async () => {
    const now = new Date("2026-12-01T00:00:00Z");
    const old = new Date("2026-10-01T00:00:00Z");
    const a = await mkUser();
    const b = await mkUser();
    await recordEvent(db, null, "campaign_open", { meta: { code: "a" }, now });
    await recordEvent(db, null, "campaign_open", { meta: { code: "a" }, now });
    await recordEvent(db, null, "campaign_open", { meta: { code: "b" }, now });
    await recordEvent(db, null, "campaign_open", { meta: { code: "old" }, now: old });
    await recordEvent(db, a.id, "campaign_signup", { meta: { code: "b" }, now });
    await recordEvent(db, b.id, "campaign_signup", { meta: { code: "b" }, now });
    await recordEvent(db, a.id, "campaign_first_message", { meta: { code: "b" }, now });
    await recordEvent(db, b.id, "campaign_signup", { meta: { code: "a" }, now });
    await recordEvent(db, a.id, "signup", { now });
    expect(await campaignRows(db, now)).toEqual([
      { code: "b", opens: 1, signups: 2, firstMessages: 1 },
      { code: "a", opens: 2, signups: 1, firstMessages: 0 },
    ]);
  });
});
