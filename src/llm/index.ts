// 모델 이름과 호출 래퍼는 이 파일에만 둔다. 다른 파일에 모델 문자열을 쓰지 않는다.
// 모델은 "provider/model" 문자열로 지정한다(공급자 교체는 문자열 교체로 흡수).

export type ModelId = `${string}/${string}`;

/** 대화용 */
export const CHAT_MODEL: ModelId = "anthropic/claude-sonnet-5-5";
/** 판단용(검수·분류·기억 추출) */
export const JUDGE_MODEL: ModelId = "anthropic/claude-haiku-5-5";

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
  /** system 전용: content의 맨 앞 이 문자열 구간을 프롬프트 캐시 블록(1시간)으로 보낸다. content는 전체 문자열 그대로 둔다. */
  cachePrefix?: string;
}

export interface LlmRequest {
  model: ModelId;
  messages: LlmMessage[];
  maxTokens?: number;
  temperature?: number;
}

export interface LlmResponse {
  text: string;
  model: ModelId;
  usage?: { inputTokens: number; outputTokens: number; cacheReadTokens?: number; cacheWriteTokens?: number };
}

/** 공급자 하나를 감싸는 어댑터. provider 이름은 ModelId의 앞부분. */
export interface LlmProvider {
  readonly provider: string;
  complete(req: LlmRequest): Promise<LlmResponse>;
}

/** "provider/model" 문자열을 분리한다. */
export function parseModelId(id: ModelId): { provider: string; model: string } {
  const i = id.indexOf("/");
  return { provider: id.slice(0, i), model: id.slice(i + 1) };
}

// ---- W2: 호출 구현 ----
// 패키지 설치가 막혀 SDK 없이 Anthropic Messages API를 fetch로 직접 호출한다(공급자: Anthropic 직접 또는 Vercel AI Gateway, Messages 호환).
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertDevOnly } from "../dev-only.js";

/** .env, .env.local을 읽는다(이미 있는 환경변수는 덮어쓰지 않는다). */
function loadEnv(): void {
  for (const f of [".env", ".env.local"]) {
    if (existsSync(f)) process.loadEnvFile(f);
  }
}

/** 공급자 선택: LLM_PROVIDER(mock|anthropic|gateway)가 있으면 그것이 이긴다(로컬 개발용 mock 강제).
 * 없으면 ANTHROPIC_API_KEY가 있을 때 직접, 없고 Gateway 토큰이 있으면 Gateway, 키가 하나도 없으면 mock. */
export function activeProvider(): "anthropic" | "gateway" | "mock" | "claude-cli" {
  loadEnv();
  const forced = process.env.LLM_PROVIDER;
  if (forced === "mock") assertDevOnly("LLM_PROVIDER=mock");
  if (forced === "claude-cli") assertDevOnly("LLM_PROVIDER=claude-cli");
  if (forced === "mock" || forced === "anthropic" || forced === "gateway" || forced === "claude-cli") return forced;
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN) return "gateway";
  return "mock";
}

/** 실제 LLM 키가 있는지. mock은 키가 아니므로 false(기존 호출자의 "키 없음" 분기를 유지한다). */
export function hasLlmKey(): boolean {
  return activeProvider() !== "mock";
}

/** 모델 상수 -> 공급자별 모델 ID. */
const PROVIDER_MODEL_ID: Record<"anthropic" | "gateway", Record<string, string>> = {
  anthropic: {
    [CHAT_MODEL]: "claude-sonnet-5-5",
    [JUDGE_MODEL]: "claude-haiku-5-5",
  },
  gateway: {
    [CHAT_MODEL]: "anthropic/claude-sonnet-5.5",
    [JUDGE_MODEL]: "anthropic/claude-haiku-5.5",
  },
};

/** USD / 100만 토큰. 출처: docs/research/2026-11-13-외부서비스-조사.md §4. */
/** cacheWrite는 1시간 캐시 쓰기(입력가 2배). */
const PRICE_PER_MTOK: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  [JUDGE_MODEL]: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.2 },
  [CHAT_MODEL]: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 4 },
};

/** inputTokens는 캐시 읽기·쓰기를 제외한 입력 토큰(Anthropic usage.input_tokens 기준). */
export function estimateCostUsd(
  model: ModelId,
  usage: { inputTokens: number; outputTokens: number; cacheReadTokens?: number; cacheWriteTokens?: number },
): number {
  const p = PRICE_PER_MTOK[model];
  if (!p) return 0;
  return (
    (usage.inputTokens * p.input +
      usage.outputTokens * p.output +
      (usage.cacheReadTokens ?? 0) * p.cacheRead +
      (usage.cacheWriteTokens ?? 0) * p.cacheWrite) /
    1_000_000
  );
}

const ENDPOINT = {
  anthropic: "https://api.anthropic.com/v1/messages",
  gateway: "https://ai-gateway.vercel.sh/v1/messages",
} as const;

type SystemBlock = { type: "text"; text: string; cache_control?: { type: "ephemeral"; ttl: "1h" } };

/** system 메시지들을 Messages API system 블록 배열로 만든다. cachePrefix가 content 앞부분이면 그 구간만 캐시 블록. */
export function systemBlocks(messages: LlmMessage[]): SystemBlock[] {
  const out: SystemBlock[] = [];
  for (const m of messages) {
    if (m.role !== "system") continue;
    const p = m.cachePrefix;
    if (p && m.content.startsWith(p)) {
      out.push({ type: "text", text: p, cache_control: { type: "ephemeral", ttl: "1h" } });
      const rest = m.content.slice(p.length).replace(/^\n+/, "");
      if (rest) out.push({ type: "text", text: rest });
    } else {
      out.push({ type: "text", text: m.content });
    }
  }
  return out;
}

export const anthropicProvider: LlmProvider = {
  provider: "anthropic",
  async complete(req) {
    const kind = activeProvider();
    if (kind === "mock" || kind === "claude-cli") throw new Error("LLM 키 없음(ANTHROPIC_API_KEY, AI_GATEWAY_API_KEY, VERCEL_OIDC_TOKEN)");
    const model = PROVIDER_MODEL_ID[kind][req.model];
    if (!model) throw new Error(`모델 매핑 없음: ${req.model} (${kind})`);
    const headers: Record<string, string> =
      kind === "anthropic"
        ? {
            "content-type": "application/json",
            "x-api-key": process.env.ANTHROPIC_API_KEY!,
            "anthropic-version": "2023-06-01",
          }
        : {
            "content-type": "application/json",
            authorization: `Bearer ${process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN}`,
          };
    const system = systemBlocks(req.messages);
    const messages = req.messages.filter((m) => m.role !== "system").map(({ role, content }) => ({ role, content }));
    type AnthropicData = {
      content: { type: string; text?: string }[];
      stop_reason?: string;
      usage?: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
    };
    let maxTokens = req.maxTokens ?? 1024;
    let data!: AnthropicData;
    let text = "";
    // thinking이 무시되어 max_tokens를 다 쓰고 text가 없으면 한도를 올려 1회만 재시도한다.
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(ENDPOINT[kind], {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          temperature: req.temperature ?? 0,
          // 기본값이 thinking이라 max_tokens를 사고에 다 쓰고 text 없이 끝나는 일이 있었다(빈 말풍선).
          thinking: { type: "disabled" },
          // 일부 공급자(bedrock 등)가 thinking 비활성을 무시하므로 gateway는 anthropic 공급자를 먼저 쓰게 한다(F6).
          ...(kind === "gateway" ? { providerOptions: { gateway: { order: ["anthropic"] } } } : {}),
          ...(system.length ? { system } : {}),
          messages,
        }),
      });
      if (!res.ok) throw new Error(`${kind} ${res.status}: ${await res.text()}`);
      data = (await res.json()) as AnthropicData;
      text = data.content.filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
      if (text) break;
      console.error(
        "[llm] no-text response",
        JSON.stringify({
          kind,
          model,
          stop_reason: data.stop_reason,
          types: data.content?.map((c) => c.type),
          usage: data.usage,
        }),
      );
      if (attempt === 1 || data.stop_reason !== "max_tokens") break;
      maxTokens = Math.max(1024, 4 * (req.maxTokens ?? 1024));
    }
    return {
      text,
      model: req.model,
      usage: data.usage
        ? {
            inputTokens: data.usage.input_tokens,
            outputTokens: data.usage.output_tokens,
            cacheReadTokens: data.usage.cache_read_input_tokens ?? 0,
            cacheWriteTokens: data.usage.cache_creation_input_tokens ?? 0,
          }
        : undefined,
    };
  },
};

// 출시 금지: claude-cli는 이 맥에 로그인된 Claude Code(구독)로 호출하는 로컬 개발 전용 공급자.
// LLM_PROVIDER=claude-cli로 강제했을 때만 선택된다. maxTokens·temperature는 CLI로 넘길 수 없어 무시한다.
const CLAUDE_CLI_MODEL: Record<string, string> = {
  [CHAT_MODEL]: "sonnet",
  [JUDGE_MODEL]: "haiku",
};

export const claudeCliProvider: LlmProvider = {
  provider: "claude-cli",
  async complete(req) {
    assertDevOnly("claude-cli LLM");
    const model = CLAUDE_CLI_MODEL[req.model];
    if (!model) throw new Error(`모델 매핑 없음: ${req.model} (claude-cli)`);
    const system = req.messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");
    const turns = req.messages.filter((m) => m.role !== "system");
    const last = turns.length - 1;
    // 마지막 user 메시지가 "지금 답할 메시지"임을 분명히 한다.
    const prompt =
      turns
        .map((m, i) =>
          i === last && m.role === "user"
            ? `[지금 답할 메시지]\n${m.content}`
            : `[${m.role === "user" ? "사용자" : "너(이전 답)"}]\n${m.content}`,
        )
        .join("\n\n") + "\n\n위 마지막 메시지에 대한 다음 답 한 개의 본문만 출력한다. 대화 기록 형식·접두어는 쓰지 않는다.";
    const cwd = mkdtempSync(join(tmpdir(), "llm-claude-cli-"));
    const env = { ...process.env };
    for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "AI_GATEWAY_API_KEY"]) delete env[k];
    try {
      const out = await new Promise<string>((resolve, reject) => {
        const child = spawn(
          "claude",
          [
            "-p",
            "--model", model,
            "--system-prompt", system || "다음 답 한 개의 본문만 출력한다.",
            "--tools", "",
            "--output-format", "json",
            "--no-session-persistence",
            "--setting-sources", "",
            "--strict-mcp-config",
            "--disable-slash-commands",
          ],
          { cwd, env, stdio: ["pipe", "pipe", "pipe"], timeout: 90_000 },
        );
        let stdout = "";
        let stderr = "";
        child.stdout.on("data", (d) => (stdout += d));
        child.stderr.on("data", (d) => (stderr += d));
        child.on("error", reject);
        child.on("close", (code, signal) => {
          if (code !== 0) reject(new Error(`claude-cli 종료 ${code ?? signal}: ${(stderr || stdout).slice(0, 500)}`));
          else resolve(stdout);
        });
        child.stdin.end(prompt);
      });
      type CliJson = {
        result?: string;
        is_error?: boolean;
        usage?: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number };
      };
      const data = JSON.parse(out) as CliJson;
      const text = (data.result ?? "").trim();
      if (data.is_error || !text) throw new Error(`claude-cli 빈 응답/오류: ${out.slice(0, 500)}`);
      return {
        text,
        model: req.model,
        usage: data.usage
          ? {
              inputTokens: data.usage.input_tokens,
              outputTokens: data.usage.output_tokens,
              cacheReadTokens: data.usage.cache_read_input_tokens ?? 0,
            }
          : undefined,
      };
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  },
};

// 출시 금지: mock은 로컬 개발 전용. 키가 없을 때만 자동 선택되며, UI는 dev_banner를 띄워야 한다.
const MOCK_REPLIES = [
  "Hey, you're here. I was just thinking about that.",
  "Hmm, tell me more. I'm listening.",
  "Okay, wait, that's actually kind of funny. Say it again?",
] as const;
const MOCK_REPLIES_JA = [
  "あ、来てくれたんですね。ちょうどそのことを考えていました。",
  "うん、もう少し聞かせてください。ちゃんと聞いていますよ。",
  "ちょっと待って、それ、けっこうおもしろいです。もう一回言ってください。",
] as const;

export const mockProvider: LlmProvider = {
  provider: "mock",
  async complete(req) {
    const last = [...req.messages].reverse().find((m) => m.role === "user")?.content ?? "";
    let h = 0;
    for (const ch of last) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
    const replies = /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(last) ? MOCK_REPLIES_JA : MOCK_REPLIES;
    return {
      text: replies[h % replies.length] as string,
      model: req.model,
      usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0 },
    };
  },
};

const providers: Record<string, LlmProvider> = { anthropic: anthropicProvider };

export async function complete(req: LlmRequest): Promise<LlmResponse> {
  // 키가 없으면(mock) 모델 공급자와 상관없이 mock이 받는다. 출시 금지.
  if (activeProvider() === "mock") {
    assertDevOnly("LLM mock 응답");
    return mockProvider.complete(req);
  }
  if (activeProvider() === "claude-cli") return claudeCliProvider.complete(req);
  const p = providers[parseModelId(req.model).provider];
  if (!p) throw new Error(`공급자 없음: ${req.model}`);
  return p.complete(req);
}
