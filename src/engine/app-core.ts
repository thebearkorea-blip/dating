// 웹 server action과 앱 REST(/api/app/v1)가 같이 부르는 공유 로직. 한도·안전·소유권 검사는 여기(또는 여기서 부르는 엔진 함수) 안에만 둔다.
// next/cache·next/server·next/navigation·cookies는 쓰지 않는다(호출부 몫). 던지지 않고 결과 값으로 돌려준다.
import { clerkClient } from "@clerk/nextjs/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { cancelSubscriptionNow } from "../billing/stripe.js";
import { getPlanView } from "../billing/index.js";
import type { Db } from "../db/client";
import { characters, memories, messages, platformIdentities, relationships, users } from "../db/schema/index";
import { CITIES } from "../app/onboarding/cities";
import { profileTz, validIanaTz } from "../app/settings/tz";
import { ageGate } from "../policy/age-gate.js";
import { fmt, getAvatarUrl, getCharacterId, getProduct, getStrings } from "../product/index.js";
import { now as clockNow } from "../clock.js";
import { generateReplyFor, recordUserMessage, relDayOf } from "./chat.js";
import { characterName, characterProfile } from "./character-profile.js";
import { findOwnedRelationship, isUuid, loadChatMeta, loadMessages, PAGE_LIMIT, type MessageQuery } from "./chat-view.js";
import { deleteAccount as wipeAccount } from "./data-deletion.js";
import { recordEvent } from "./events.js";
import { fillScene, firstOpenScene, sceneTag } from "./first-week.js";
import { himActivity, loadSentPhotos } from "./him-view.js";
import { getQuotaToday } from "./quota.js";
import { BURST_LIMIT, recentUserMessageCount } from "./support.js";

export type UserRow = typeof users.$inferSelect;

export const TERMS_VERSION = "2026-11-17";
/** 앱 최소 지원 버전. 이보다 낮은 앱은 강제 업데이트 화면을 보인다. */
export const MIN_APP_VERSION = "1.0.0";

// --- 메시지 보내기 ---

/**
 * 사용자 메시지만 저장하고, 답장 생성(LLM)은 reply 콜백으로 돌려준다(호출부가 응답 뒤 after()에서 돌린다).
 * 연타 제한·uuid·인용 대상 검사·중복 id 처리가 여기에 있다. 한도·안전 검사는 reply 안의 generateReplyFor가 한다.
 */
export async function sendUserMessage(
  db: Db,
  userId: string,
  text: string,
  id: string,
  replyTo?: string | null,
): Promise<{ result: { ok: boolean; limited?: boolean }; reply?: () => Promise<void> }> {
  try {
    if (typeof id !== "string" || !isUuid(id)) return { result: { ok: false } };
    if (replyTo != null && (typeof replyTo !== "string" || !isUuid(replyTo))) return { result: { ok: false } };
    // 연타 제한(W4): 최근 60초에 이미 BURST_LIMIT개를 보냈으면 저장하지 않는다. 클라이언트는 글자를 남기고 안내한다.
    if ((await recentUserMessageCount(db, userId, clockNow())) >= BURST_LIMIT) return { result: { ok: false, limited: true } };
    const r = await recordUserMessage({ db }, userId, String(text), id, replyTo ?? null);
    if (r.status === "duplicate") return { result: { ok: true } };
    if (r.status === "ok") {
      return {
        result: { ok: true },
        reply: async () => {
          try {
            await generateReplyFor({ db }, userId, r.relId, r.userMsgId, String(text));
          } catch (e) {
            console.error("generateReplyFor failed", e);
          }
        },
      };
    }
    return { result: { ok: true } };
  } catch {
    return { result: { ok: false } };
  }
}

// --- 메시지 목록(웹 /api/chat/messages와 앱 공용) ---

/** ?after=<id> | ?before=<id>&limit=50 | ?around=<id> | (없음=최신). rel은 선택, 본인 관계일 때만. 없거나 남의 것이면 null(404). */
export async function loadChatPage(
  db: Db,
  userId: string,
  p: { after?: string | null; before?: string | null; around?: string | null; limit?: string | null; rel?: string | null },
  now: Date,
) {
  const rel = await findOwnedRelationship(db, userId, p.rel ?? undefined);
  if (!rel) return null;
  const limit = Math.min(Math.max(Number.parseInt(p.limit ?? "", 10) || PAGE_LIMIT, 1), PAGE_LIMIT);
  const q: MessageQuery = p.after
    ? { mode: "after", id: p.after }
    : p.before
      ? { mode: "before", id: p.before, limit }
      : p.around
        ? { mode: "around", id: p.around }
        : { mode: "latest" };
  const page = await loadMessages(db, rel.id, q, now);
  if (!page) return null;
  const meta = await loadChatMeta(db, rel, now);
  return { messages: page.messages, serverNow: meta.serverNow, wakeAt: meta.wakeAt, typing: meta.typing, hasMoreBefore: page.hasMoreBefore, activity: meta.activity, mine: meta.mine, charReactions: meta.charReactions };
}

// --- 설정 ---

const HM = /^([01]?\d|2[0-3]):[0-5]\d$/;
export const validWindow = (start: unknown, end: unknown): boolean => typeof start === "string" && typeof end === "string" && HM.test(start) && HM.test(end) && start !== end;
export const validPushMax = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 4;

/** 수신 시간대·하루 최대 선톡 수. 유효한 값만 저장한다. */
export async function saveSettingsCore(db: Db, userId: string, input: { start?: unknown; end?: unknown; max?: unknown }): Promise<void> {
  const set: { pushWindow?: { start: string; end: string }; pushMax?: number } = {};
  if (validWindow(input.start, input.end)) set.pushWindow = { start: input.start as string, end: input.end as string };
  if (validPushMax(input.max)) set.pushMax = input.max;
  if (Object.keys(set).length > 0) {
    await db.update(relationships).set(set).where(and(eq(relationships.userId, userId), eq(relationships.characterId, getCharacterId())));
  }
}

/**
 * 이름·도시·시간대. 도시를 바꿨을 때만 시간대를 그 도시 값으로 맞춘다(도시 "other"는 유효한 IANA tz).
 * tzAlone: 도시 없이 timezone만 온 경우(앱)에도 유효한 IANA면 저장한다.
 */
export async function saveProfileCore(db: Db, user: UserRow, input: { name?: unknown; city?: unknown; tz?: unknown; tzAlone?: boolean }): Promise<void> {
  const name = String(input.name ?? "").trim().slice(0, 40);
  const city = CITIES.find((c) => c.id === input.city);
  const set: { displayName?: string; city?: string; tz?: string } = {};
  if (name) set.displayName = name;
  if (city) {
    const tz = profileTz(city.id, input.tz, user.city);
    if (city.id !== user.city) set.city = city.id;
    if (tz) set.tz = tz;
  } else if (input.tzAlone) {
    const tz = validIanaTz(input.tz);
    if (tz) set.tz = tz;
  }
  if (Object.keys(set).length > 0) await db.update(users).set(set).where(eq(users.id, user.id));
}

// --- 기억 ---

/** 내 관계의 기억만 지운다(소프트 삭제). 없거나 남의 것이면 "not_found". */
export async function deleteMemoryCore(db: Db, userId: string, memoryId: string): Promise<"ok" | "not_found"> {
  if (!isUuid(memoryId)) return "not_found";
  const rel = await findOwnedRelationship(db, userId);
  if (!rel) return "not_found";
  const done = await db
    .update(memories)
    .set({ deletedAt: new Date() })
    .where(and(eq(memories.id, memoryId), eq(memories.relId, rel.id), isNull(memories.deletedAt)))
    .returning({ id: memories.id });
  return done.length > 0 ? "ok" : "not_found";
}

export async function listMemories(db: Db, userId: string): Promise<{ id: string; fact: string; learnedAt: string }[] | null> {
  const rel = await findOwnedRelationship(db, userId);
  if (!rel) return null;
  const rows = await db
    .select({ id: memories.id, fact: memories.fact, learnedAt: memories.learnedAt })
    .from(memories)
    .where(and(eq(memories.relId, rel.id), eq(memories.userVisible, true), isNull(memories.deletedAt)))
    .orderBy(desc(memories.learnedAt));
  return rows.map((m) => ({ id: m.id, fact: m.fact, learnedAt: m.learnedAt.toISOString() }));
}

// --- 온보딩 ---

export type OnboardingResult = "invalid" | "underage" | "preparing" | "no_content" | "ok";

export interface OnboardingInput {
  displayName: unknown;
  city: unknown;
  tz: unknown;
  birthYear: unknown;
  aiNotice: boolean;
  terms: boolean;
}

function validTz(tz: string): boolean {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: tz });
    return tz !== "";
  } catch {
    return false;
  }
}

/**
 * 가입 완료. 연령 판정(ageGate)이 여기에 있다. 웹은 18+는 관계 생성, 14~17은 "preparing"(생년만 저장), 13 미만은 "underage".
 * adultOnly(앱)면 14~17도 관계를 만들지 않고 "underage"를 돌려준다(생년·연령대는 웹과 같이 저장 — 이후 모든 인증 경로가 403).
 * inviteToken: 웹 초대 쿠키 값. 소비했으면 consumedInvite true.
 */
export async function completeOnboardingCore(
  db: Db,
  user: UserRow,
  input: OnboardingInput,
  opts: { adultOnly?: boolean; inviteToken?: string | null } = {},
): Promise<{ result: OnboardingResult; consumedInvite: boolean }> {
  const out = (result: OnboardingResult, consumedInvite = false) => ({ result, consumedInvite });
  const name = String(input.displayName ?? "").trim().slice(0, 40);
  const city = CITIES.find((c) => c.id === input.city);
  const birthYear = Number(input.birthYear);
  if (!name || !city || !Number.isInteger(birthYear) || !input.aiNotice || !input.terms) return out("invalid");

  const gate = ageGate(birthYear);
  if (gate.kind === "rejected") return out("underage");

  const postedTz = String(input.tz ?? "");
  const tz = validTz(postedTz) ? postedTz : city.tz;

  await db
    .update(users)
    .set({
      displayName: name,
      city: city.id,
      tz,
      birthYear,
      birthYearVerified: false,
      ageBand: gate.ageBand,
      aiNoticeAcceptedAt: new Date(),
    })
    .where(eq(users.id, user.id));

  await recordEvent(db, user.id, "terms_accepted", { once: "ever", meta: { version: TERMS_VERSION } });

  if (gate.kind === "preparing") return out(opts.adultOnly ? "underage" : "preparing");

  const characterId = getCharacterId();
  const [character] = await db.select({ id: characters.id }).from(characters).where(eq(characters.id, characterId)).limit(1);
  if (!character) return out("no_content");

  const token = opts.inviteToken ?? null;
  await db.transaction(async (tx) => {
    const [rel] = await tx
      .insert(relationships)
      .values({ userId: user.id, characterId, mode: "romance", startedAt: new Date(), stage: 1, affection: 0 })
      .onConflictDoNothing()
      .returning();
    if (!rel) return;
    let seedMemory: string | null = null;
    if (token) {
      const [identity] = await tx
        .update(platformIdentities)
        .set({ userId: user.id, claimedAt: new Date() })
        .where(and(eq(platformIdentities.token, token), isNull(platformIdentities.userId)))
        .returning();
      seedMemory = identity?.seedMemory ?? null;
      if (seedMemory) await tx.insert(memories).values({ relId: rel.id, fact: seedMemory });
    }
    // 첫 접속 장면(first_open_*): 직접 가입은 direct, 초대 링크는 via_link. 대본이 없으면 아무것도 보내지 않는다.
    const scene = firstOpenScene(characterId, !!token);
    if (scene) {
      const texts = fillScene(scene.bubbles, { user_name: name, seed_memory: seedMemory });
      const start = Date.now();
      for (const [i, text] of texts.entries()) {
        const when = new Date(start + i * 4000);
        await tx.insert(messages).values({ relId: rel.id, at: when, deliverAt: when, sender: "char", text, origin: "scene", tag: sceneTag(scene) });
      }
    }
  });

  await recordEvent(db, user.id, "signup", { once: "ever", meta: token ? { invite: true } : undefined });
  return out("ok", !!token);
}

// --- 계정 삭제 ---

/** 구독을 먼저 끊고(실패하면 삭제 중단 → "billing_failed") 앱 데이터와 Clerk 계정을 지운다. */
export async function deleteAccountCore(db: Db, user: UserRow): Promise<"ok" | "billing_failed"> {
  try {
    await cancelSubscriptionNow(db, user.id);
  } catch (e) {
    console.error("cancelSubscriptionNow failed", user.id, e);
    return "billing_failed";
  }
  await wipeAccount(db, user.id);
  // dev-login 사용자(clerkUserId 없음)는 건너뛴다. Clerk 삭제가 실패해도 앱 데이터 삭제는 이미 끝났다.
  if (user.clerkUserId) {
    try {
      await (await clerkClient()).users.deleteUser(user.clerkUserId);
    } catch (e) {
      console.error("clerk deleteUser failed", user.clerkUserId, e);
    }
  }
  return "ok";
}

// --- 앱 읽기 화면 ---

/** 미성년 판정. 가입된 사용자의 생년·연령대가 18+가 아니면 true(미가입이면 false). */
export function isUnderageUser(user: Pick<UserRow, "birthYear" | "ageBand">): boolean {
  if (user.ageBand === "14-17") return true;
  if (user.birthYear != null && ageGate(user.birthYear).kind !== "romance") return true;
  return false;
}

async function characterView(db: Db) {
  const [c] = await db.select().from(characters).where(eq(characters.id, getCharacterId())).limit(1);
  const name = characterName(c?.name);
  return { c, name, initial: name.slice(0, 1), avatarUrl: getAvatarUrl() };
}

export async function loadAppMe(db: Db, user: UserRow, now: Date) {
  const rel = await findOwnedRelationship(db, user.id);
  const plan = await getPlanView(db, user.id, now);
  const quota = await getQuotaToday(db, user.id, now);
  const { name, initial, avatarUrl } = await characterView(db);
  return {
    onboarded: !!rel,
    displayName: user.displayName,
    plan: plan.plan,
    quota: { limit: quota.limit, left: quota.left },
    product: getProduct(),
    minAppVersion: MIN_APP_VERSION,
    character: { name, initial, avatarUrl, activity: rel ? await himActivity(db, rel, now) : "" },
  };
}

export async function loadAppHim(db: Db, userId: string, now: Date) {
  const rel = await findOwnedRelationship(db, userId);
  if (!rel) return null;
  const { c, name, initial, avatarUrl } = await characterView(db);
  if (!c) return null;
  const str = getStrings();
  const profile = characterProfile();
  const days = -(await relDayOf(db));
  const debutLine = days < 0 ? null : days === 0 ? str["him.debutToday"] : days === 1 ? str["him.debutTomorrow"] : fmt(str["him.debutIn"], { days });
  const position = profile?.position ?? ((c.bible as { position?: string[] }).position ?? []).join(" · ");
  const group = getProduct() === "jp" ? (profile?.agency ?? c.groupName) : c.groupName;
  const photos = await loadSentPhotos(db, rel.id, now);
  return {
    name,
    initial,
    avatarUrl,
    aiTag: str["him.aiTag"],
    tagline: profile?.tagline ?? "",
    debutLine,
    activity: await himActivity(db, rel, now),
    group,
    position,
    age: c.age,
    aboutTitle: profile?.tagline ? fmt(str["him.about"], { name }) : null,
    aboutBody: profile?.tagline ? fmt(str["him.aboutBody"], { name, tagline: profile.tagline }) : null,
    photos: photos.map((p) => ({ messageId: p.messageId, mediaId: p.mediaId, url: `/api/media/${p.mediaId}`, at: p.at })),
  };
}

export async function loadAppSettings(db: Db, userId: string, now: Date) {
  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) return null;
  const [rel] = await db
    .select({ pushWindow: relationships.pushWindow, pushMax: relationships.pushMax })
    .from(relationships)
    .where(and(eq(relationships.userId, userId), eq(relationships.characterId, getCharacterId())))
    .limit(1);
  if (!rel) return null;
  const plan = await getPlanView(db, userId, now);
  const quota = await getQuotaToday(db, userId, now);
  const w = (rel.pushWindow as { start?: string; end?: string } | null) ?? {};
  const str = getStrings();
  return {
    displayName: user.displayName,
    city: user.city,
    timezone: user.tz,
    cities: CITIES.map((c) => ({ id: c.id, label: str[`city.${c.id}`] })),
    pushWindow: { start: w.start ?? "09:00", end: w.end ?? "23:00" },
    pushMax: rel.pushMax ?? 2,
    plan: { plan: plan.plan, periodEnd: plan.periodEnd ? plan.periodEnd.toISOString() : null, cancelAtPeriodEnd: plan.cancelAtPeriodEnd },
    quota: { limit: quota.limit, left: quota.left },
  };
}
