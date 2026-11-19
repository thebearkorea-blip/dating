import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { ApiError, type Api, type Message, type MessagesPage } from "@/api/types";

/** 화면에 그리는 항목 = 서버 메시지 + 아직 서버에서 안 돌아온 내 메시지. */
export interface ChatItem extends Message {
  local?: "sending" | "failed";
}

function uuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    return (ch === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const FALLBACK_MS = 5000;

/** 메시지 목록·폴링·보내기·반응. 서버 계약대로 그의 답장은 GET messages?after= 를 wakeAt 에 맞춰 폴링해서 받는다. */
export function useChat(api: Api) {
  const [server, setServer] = useState<Message[]>([]);
  const [pending, setPending] = useState<ChatItem[]>([]);
  const [typing, setTyping] = useState(false);
  const [activity, setActivity] = useState("");
  const [offline, setOffline] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const serverRef = useRef<Message[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alive = useRef(true);
  const pollNow = useRef<() => void>(() => {});

  const applyPage = useCallback((page: MessagesPage, incremental: boolean) => {
    let list = incremental ? [...serverRef.current] : [];
    for (const m of page.messages) if (!list.some((x) => x.id === m.id)) list.push(m);
    if (!incremental) list = [...page.messages];
    // 읽음 상태는 내 마지막 메시지에만. mine 이 가리키는 것으로 갱신한다.
    list = list.map((m) => {
      if (m.sender !== "user") return m;
      const { status: _s, readAt: _r, ...rest } = m;
      void _s;
      void _r;
      return page.mine && page.mine.id === m.id ? { ...rest, status: page.mine.status, ...(page.mine.readAt ? { readAt: page.mine.readAt } : {}) } : rest;
    });
    for (const cr of page.charReactions) list = list.map((m) => (m.id === cr.id ? { ...m, reactions: { ...m.reactions, char: cr.emoji } } : m));
    serverRef.current = list;
    setServer(list);
    setPending((p) => p.filter((x) => !list.some((m) => m.id === x.id)));
    setTyping(page.typing);
    setActivity(page.activity);
  }, []);

  const schedule = useCallback((page: MessagesPage | null) => {
    if (!alive.current) return;
    if (timer.current) clearTimeout(timer.current);
    let delay = FALLBACK_MS;
    if (page) {
      if (page.typing) delay = 1500;
      else if (page.wakeAt) delay = Math.min(Math.max(Date.parse(page.wakeAt) - Date.parse(page.serverNow), 500), FALLBACK_MS);
    }
    timer.current = setTimeout(() => pollNow.current(), delay);
  }, []);

  const poll = useCallback(async () => {
    const last = serverRef.current.length ? serverRef.current[serverRef.current.length - 1] : null;
    try {
      const page = await api.getMessages(last ? { after: last.id } : undefined);
      if (!alive.current) return;
      applyPage(page, !!last);
      setOffline(false);
      setLoaded(true);
      schedule(page);
    } catch (e) {
      if (!alive.current) return;
      // ApiError(401·403·409)는 AppProvider 훅이 화면을 바꾼다. 그 외는 연결 문제로 본다.
      if (!(e instanceof ApiError)) setOffline(true);
      setLoaded(true);
      schedule(null);
    }
  }, [api, applyPage, schedule]);
  pollNow.current = () => void poll();

  useEffect(() => {
    alive.current = true;
    void poll();
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") void poll();
    });
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
      sub.remove();
    };
  }, [poll]);

  const post = useCallback(
    async (item: ChatItem) => {
      setPending((p) => p.map((x) => (x.id === item.id ? { ...x, local: "sending" } : x)));
      try {
        const r = await api.postMessage({ id: item.id, text: item.text, replyTo: item.replyTo?.id ?? null });
        // limited(60초 10개)는 글자를 남기고 조용히 "再送" 상태로 둔다. 문구를 대화에 넣지 않는다.
        if (!r.ok) throw new ApiError(200, "limited");
        setOffline(false);
        void poll();
      } catch (e) {
        if (!(e instanceof ApiError)) setOffline(true);
        setPending((p) => p.map((x) => (x.id === item.id ? { ...x, local: "failed" } : x)));
      }
    },
    [api, poll],
  );

  const send = useCallback(
    (text: string, replyTo: Message | null) => {
      const item: ChatItem = {
        id: uuid(),
        sender: "user",
        text,
        mediaId: null,
        at: new Date().toISOString(),
        replyTo: replyTo ? { id: replyTo.id, sender: replyTo.sender, text: replyTo.text.slice(0, 200), mediaId: replyTo.mediaId } : null,
        reactions: {},
        local: "sending",
      };
      setPending((p) => [...p, item]);
      void post(item);
    },
    [post],
  );

  const retry = useCallback(
    (id: string) => {
      const item = pending.find((x) => x.id === id);
      if (item) void post(item);
    },
    [pending, post],
  );

  const react = useCallback(
    (id: string, emoji: string | null) => {
      const before = serverRef.current;
      const next = before.map((m) => {
        if (m.id !== id) return m;
        const { user: _u, ...rest } = m.reactions;
        void _u;
        return { ...m, reactions: emoji ? { ...rest, user: emoji } : rest };
      });
      serverRef.current = next;
      setServer(next);
      api.putReaction(id, emoji).catch(() => {
        serverRef.current = before;
        setServer(before);
      });
    },
    [api],
  );

  const items: ChatItem[] = [...server, ...pending];
  return { items, typing, activity, offline, loaded, send, retry, react };
}
