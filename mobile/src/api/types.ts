/** 서버 계약: src/app/api/app/v1/README.md (2026-11-19 확정본)를 그대로 따른다. */

export type Sender = "user" | "char" | "member";

export interface Message {
  id: string;
  sender: Sender;
  text: string;
  mediaId: string | null;
  /** ISO */
  at: string;
  replyTo: { id: string; sender: Sender; text: string; mediaId: string | null } | null;
  /** user = 내 반응(그의 메시지에), char = 그의 반응(내 메시지에) */
  reactions: { user?: string; char?: string };
  /** 내 마지막 메시지에만 */
  status?: "read" | "delivered";
  readAt?: string;
}

export interface MessagesPage {
  messages: Message[];
  serverNow: string;
  /** 다음 상태 변화 시각. 그때 다시 조회 */
  wakeAt: string | null;
  typing: boolean;
  hasMoreBefore: boolean;
  activity: string;
  mine: { id: string; status: "read" | "delivered"; readAt: string | null } | null;
  charReactions: { id: string; emoji: string }[];
}

export interface MessagesQuery {
  after?: string;
  before?: string;
  limit?: number;
}

export interface Character {
  name: string;
  initial: string;
  avatarUrl: string | null;
  activity: string;
}

export interface Me {
  /** false 이면 온보딩 */
  onboarded: boolean;
  displayName: string;
  plan: "free" | "paid";
  quota: { limit: number; left: number };
  product: "jp" | "us";
  /** 앱 버전이 이보다 낮으면 강제 업데이트 */
  minAppVersion: string;
  character: Character;
}

export type CityId = "seoul" | "tokyo" | "london" | "new_york" | "los_angeles" | "sydney" | "other";

export interface OnboardingInput {
  displayName: string;
  city: CityId;
  timezone: string;
  birthYear: number;
  aiNotice: boolean;
  terms: boolean;
  aiTransferConsent: boolean;
}

export interface SendInput {
  /** 클라이언트가 만든 uuid. 재시도해도 같은 값 */
  id: string;
  text: string;
  replyTo: string | null;
}

/** limited=true: 60초에 10개 이상. 글자를 남기고 안내. 하루 한도 소진은 {ok:true}이고 그의 답으로 들어온다. */
export interface SendResult {
  ok: boolean;
  limited?: boolean;
}

export interface Him {
  name: string;
  initial: string;
  avatarUrl: string | null;
  aiTag: string;
  tagline: string;
  debutLine: string | null;
  activity: string;
  group: string;
  position: string;
  age: number;
  aboutTitle: string | null;
  aboutBody: string | null;
  photos: { messageId: string; mediaId: string; url: string; at: string }[];
}

export interface Memory {
  id: string;
  fact: string;
  learnedAt: string;
}

export interface SettingsPlan {
  plan: "free" | "paid";
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface Settings {
  displayName: string;
  city: CityId;
  timezone: string;
  cities: { id: CityId; label: string }[];
  pushWindow: { start: string; end: string };
  pushMax: number;
  plan: SettingsPlan;
  quota: { limit: number; left: number };
}

export type SettingsPatch = Partial<Pick<Settings, "displayName" | "city" | "timezone" | "pushWindow" | "pushMax">>;

export type ReportReason = "inappropriate" | "hurtful" | "out_of_character" | "other";

export interface Api {
  getMe(): Promise<Me>;
  postOnboarding(input: OnboardingInput): Promise<void>;
  getMessages(q?: MessagesQuery): Promise<MessagesPage>;
  postMessage(input: SendInput): Promise<SendResult>;
  putReaction(id: string, emoji: string | null): Promise<void>;
  postReport(id: string, reason: ReportReason): Promise<void>;
  postApology(text: string): Promise<"accepted" | "declined" | "too_early" | "other">;
  getHim(): Promise<Him>;
  getMemories(): Promise<Memory[]>;
  deleteMemory(id: string): Promise<void>;
  getSettings(): Promise<Settings>;
  patchSettings(patch: SettingsPatch): Promise<Settings>;
  deleteConversations(): Promise<void>;
  deleteAccount(): Promise<void>;
  /** Expo 푸시 토큰 등록·삭제(mock 은 아무것도 하지 않는다) */
  putPushToken(token: string): Promise<void>;
  deletePushToken(token: string): Promise<void>;
  /** 사진 말풍선·전체 화면용 이미지 소스. mock 은 null(자리 표시 상자). */
  mediaSource(mediaId: string): Promise<{ uri: string; headers?: Record<string, string> } | null>;
}

/** 서버 오류. code 는 본문 {"error": code}. */
export class ApiError extends Error {
  constructor(public status: number, public code?: string) {
    super(code ?? `HTTP ${status}`);
  }
}
