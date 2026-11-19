import type { ApiHooks } from "./client";
import { ApiError, type Api, type Him, type Me, type Memory, type Message, type MessagesPage, type Settings } from "./types";

/** EXPO_PUBLIC_MOCK=1 용 서버 없는 가짜 API. 시뮬레이터 확인 전용이며 메모리에만 있다(앱 재시작 시 초기화). 대화 중 "/fail" 을 보내면 한 번 전송 실패를 낸다. */

interface Row extends Message {
  deliverAt: number;
  seenAt: number | null;
}

const ACTIVITY = "台本の読み合わせ中";
const REPLIES = ["お疲れさま。今日はどんな一日でしたか?", "そうなんですね。もう少し聞かせてください。", "ありがとう。ちょうど台本を読んでいたところです。", "こちらは今日、少し肌寒いです。そちらはどうですか?"];
const CITIES: Settings["cities"] = [
  { id: "seoul", label: "ソウル" },
  { id: "tokyo", label: "東京" },
  { id: "london", label: "ロンドン" },
  { id: "new_york", label: "ニューヨーク" },
  { id: "los_angeles", label: "ロサンゼルス" },
  { id: "sydney", label: "シドニー" },
  { id: "other", label: "その他" },
];

const iso = (ms: number) => new Date(ms).toISOString();

export function createMockApi(hooks: ApiHooks): Api {
  let seq = 1;
  let underage = false;
  let onboarded = false;
  let displayName = "";
  let city: Settings["city"] = "tokyo";
  let timezone = "Asia/Tokyo";
  let pushWindow = { start: "09:00", end: "23:00" };
  let pushMax = 2;
  let quotaLeft = 5;
  let rows: Row[] = [];
  let memories: Memory[] = [];
  let failNext = true;
  const seenIds = new Set<string>();

  const nextId = () => `m${seq++}`;
  const wait = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 120));
  const forbid = (): never => {
    hooks.onUnderage();
    throw new ApiError(403, "underage");
  };
  const needOnboarding = (): void => {
    if (underage) forbid();
    if (!onboarded) {
      hooks.onOnboardingRequired();
      throw new ApiError(409, "onboarding_required");
    }
  };

  function seed(t: number) {
    const char = (text: string, mediaId: string | null, at: number): Row => ({ id: nextId(), sender: "char", text, mediaId, at: iso(at), replyTo: null, reactions: {}, deliverAt: at, seenAt: null });
    rows = [char("はじめまして、ヨヌです。", null, t + 6000), char("手紙のようにゆっくり、話せたらうれしいです。", null, t + 9000), char("", "mock-photo", t + 13000)];
    memories = [
      { id: "mem1", fact: "コーヒーより紅茶が好き", learnedAt: iso(t) },
      { id: "mem2", fact: "朝は早起きするほうだ", learnedAt: iso(t) },
    ];
  }

  function toMessage(r: Row, now: number, lastMineId: string | null): Message {
    const { deliverAt: _d, seenAt, ...m } = r;
    void _d;
    if (r.sender === "user" && r.id === lastMineId) return seenAt !== null && seenAt <= now ? { ...m, status: "read", readAt: iso(seenAt) } : { ...m, status: "delivered" };
    return m;
  }

  function page(now: number, after?: string): MessagesPage {
    const arrived = rows.filter((r) => r.deliverAt <= now);
    const lastMine = [...arrived].reverse().find((r) => r.sender === "user");
    const list = arrived.map((r) => toMessage(r, now, lastMine?.id ?? null));
    const idx = after ? list.findIndex((m) => m.id === after) : -1;
    const pending = rows.filter((r) => r.deliverAt > now && r.sender === "char").sort((a, b) => a.deliverAt - b.deliverAt)[0];
    const seen = !!lastMine && lastMine.seenAt !== null && lastMine.seenAt <= now;
    return {
      messages: after ? (idx >= 0 ? list.slice(idx + 1) : []) : list,
      serverNow: iso(now),
      wakeAt: pending ? iso(pending.deliverAt) : null,
      typing: !!pending && now >= pending.deliverAt - 3500,
      hasMoreBefore: false,
      activity: ACTIVITY,
      mine: lastMine ? { id: lastMine.id, status: seen ? "read" : "delivered", readAt: seen && lastMine.seenAt ? iso(lastMine.seenAt) : null } : null,
      charReactions: arrived.filter((r) => r.sender === "user" && r.reactions.char).map((r) => ({ id: r.id, emoji: r.reactions.char as string })),
    };
  }

  const settings = (): Settings => ({ displayName, city, timezone, cities: CITIES, pushWindow, pushMax, plan: { plan: "free", periodEnd: null, cancelAtPeriodEnd: false }, quota: { limit: 5, left: quotaLeft } });

  return {
    async getMe() {
      if (underage) forbid();
      const me: Me = {
        onboarded,
        displayName,
        plan: "free",
        quota: { limit: 5, left: quotaLeft },
        product: "jp",
        minAppVersion: "0.0.0",
        character: { name: "ヨヌ", initial: "ヨ", avatarUrl: null, activity: onboarded ? ACTIVITY : "" },
      };
      return wait(me);
    },
    async postOnboarding(input) {
      if (new Date().getFullYear() - input.birthYear < 18) {
        underage = true;
        return forbid();
      }
      onboarded = true;
      displayName = input.displayName;
      city = input.city;
      timezone = input.timezone;
      seed(Date.now());
      return wait(undefined);
    },
    async getMessages(q) {
      needOnboarding();
      return wait(page(Date.now(), q?.after));
    },
    async postMessage(input) {
      needOnboarding();
      if (input.text.trim() === "/fail" && failNext) {
        failNext = false;
        throw new ApiError(500);
      }
      if (seenIds.has(input.id)) return wait({ ok: true });
      seenIds.add(input.id);
      const now = Date.now();
      quotaLeft = Math.max(0, quotaLeft - 1);
      const reply = input.replyTo ? rows.find((r) => r.id === input.replyTo) : undefined;
      rows.push({
        id: input.id,
        sender: "user",
        text: input.text,
        mediaId: null,
        at: iso(now),
        replyTo: reply ? { id: reply.id, sender: reply.sender, text: reply.text.slice(0, 200), mediaId: reply.mediaId } : null,
        reactions: {},
        deliverAt: now,
        seenAt: now + 2500,
      });
      const at = now + 6000 + Math.floor(Math.random() * 3000);
      rows.push({ id: nextId(), sender: "char", text: REPLIES[seq % REPLIES.length], mediaId: null, at: iso(at), replyTo: null, reactions: {}, deliverAt: at, seenAt: null });
      return wait({ ok: true });
    },
    async putReaction(id, emoji) {
      const r = rows.find((x) => x.id === id);
      if (r) {
        const { user: _u, ...rest } = r.reactions;
        void _u;
        r.reactions = emoji ? { ...rest, user: emoji } : rest;
      }
      return wait(undefined);
    },
    postReport: () => wait(undefined),
    postApology: () => wait("accepted" as const),
    async getHim() {
      needOnboarding();
      const him: Him = {
        name: "ヨヌ",
        initial: "ヨ",
        avatarUrl: null,
        aiTag: "AIキャラクター",
        tagline: "手紙のように、ゆっくり話す人。",
        debutLine: "放送開始まであと180日",
        activity: ACTIVITY,
        group: "",
        position: "俳優",
        age: 34,
        aboutTitle: "ヨヌについて",
        aboutBody: "ヨヌはAIキャラクターです。実在の人物ではありません。",
        photos: [],
      };
      return wait(him);
    },
    async getMemories() {
      needOnboarding();
      return wait([...memories]);
    },
    async deleteMemory(id) {
      memories = memories.filter((m) => m.id !== id);
      return wait(undefined);
    },
    async getSettings() {
      needOnboarding();
      return wait(settings());
    },
    async patchSettings(patch) {
      needOnboarding();
      if (patch.displayName !== undefined) displayName = patch.displayName;
      if (patch.city !== undefined) city = patch.city;
      if (patch.timezone !== undefined) timezone = patch.timezone;
      if (patch.pushWindow !== undefined) pushWindow = patch.pushWindow;
      if (patch.pushMax !== undefined) pushMax = patch.pushMax;
      return wait(settings());
    },
    async deleteConversations() {
      rows = [];
      memories = [];
      seenIds.clear();
      quotaLeft = 5;
      return wait(undefined);
    },
    async deleteAccount() {
      rows = [];
      memories = [];
      seenIds.clear();
      onboarded = false;
      underage = false;
      displayName = "";
      quotaLeft = 5;
      return wait(undefined);
    },
    putPushToken: () => wait(undefined),
    deletePushToken: () => wait(undefined),
    mediaSource: () => Promise.resolve(null),
  };
}
