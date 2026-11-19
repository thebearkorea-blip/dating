import { ApiError, type Api } from "./types";

/** 토큰을 주는 함수 하나를 주입받는다(Clerk getToken 등). null 이면 인증 헤더 없이 보낸다. */
export type TokenGetter = () => Promise<string | null>;

/** 전 경로 공통 오류 — 401 로그인 화면, 403 underage 차단 화면, 409 onboarding_required 온보딩. */
export interface ApiHooks {
  onUnauthorized(): void;
  onUnderage(): void;
  onOnboardingRequired(): void;
}

const PREFIX = "/api/app/v1";

export function createHttpApi(baseUrl: string, getToken: TokenGetter, hooks: ApiHooks): Api {
  const root = baseUrl.replace(/\/$/, "");

  async function headers(json: boolean): Promise<Record<string, string>> {
    const token = await getToken();
    return { ...(json ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) };
  }

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(root + PREFIX + path, { method, headers: await headers(body !== undefined), body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    const json: unknown = text ? JSON.parse(text) : undefined;
    if (!res.ok) {
      const code = typeof json === "object" && json !== null && "error" in json ? String((json as { error: unknown }).error) : undefined;
      if (res.status === 401) hooks.onUnauthorized();
      else if (res.status === 403 && code === "underage") hooks.onUnderage();
      else if (res.status === 409 && code === "onboarding_required") hooks.onOnboardingRequired();
      throw new ApiError(res.status, code);
    }
    return json as T;
  }

  const id = encodeURIComponent;

  return {
    getMe: () => call("GET", "/me"),
    postOnboarding: async (input) => {
      await call("POST", "/onboarding", input);
    },
    getMessages: (q) => {
      const p = new URLSearchParams();
      if (q?.after) p.set("after", q.after);
      if (q?.before) p.set("before", q.before);
      if (q?.limit) p.set("limit", String(q.limit));
      const qs = p.toString();
      return call("GET", `/messages${qs ? `?${qs}` : ""}`);
    },
    postMessage: (input) => call("POST", "/messages", input),
    putReaction: async (mid, emoji) => {
      await call("PUT", `/messages/${id(mid)}/reaction`, { emoji });
    },
    postReport: async (mid, reason) => {
      await call("POST", `/messages/${id(mid)}/report`, { reason });
    },
    postApology: async (text) => (await call<{ result: "accepted" | "declined" | "too_early" | "other" }>("POST", "/apology", { text })).result,
    getHim: () => call("GET", "/him"),
    getMemories: async () => (await call<{ memories: { id: string; fact: string; learnedAt: string }[] }>("GET", "/memories")).memories,
    deleteMemory: async (mid) => {
      await call("DELETE", `/memories/${id(mid)}`);
    },
    getSettings: () => call("GET", "/settings"),
    patchSettings: (patch) => call("PATCH", "/settings", patch),
    deleteConversations: async () => {
      await call("DELETE", "/conversations");
    },
    deleteAccount: async () => {
      await call("DELETE", "/account");
    },
    putPushToken: async (token) => {
      await call("POST", "/push-token", { token });
    },
    deletePushToken: async (token) => {
      await call("DELETE", "/push-token", { token });
    },
    mediaSource: async (mediaId) => ({ uri: `${root}/api/media/${id(mediaId)}`, headers: await headers(false) }),
  };
}
