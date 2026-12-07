import { expect, it, vi } from "vitest";
import { activeProvider, CHAT_MODEL, mockProvider } from "../../src/llm/index";

it("mock은 같은 입력에 같은 응답, usage 0", async () => {
  const req = { model: CHAT_MODEL, messages: [{ role: "user" as const, content: "hi" }] };
  const a = await mockProvider.complete(req);
  const b = await mockProvider.complete(req);
  expect(a.text).toBe(b.text);
  expect(a.usage).toMatchObject({ inputTokens: 0, outputTokens: 0 });
});

it("LLM_PROVIDER=mock은 키보다 우선한다", () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
  vi.stubEnv("LLM_PROVIDER", "");
  expect(activeProvider()).toBe("anthropic");
  vi.stubEnv("LLM_PROVIDER", "mock");
  expect(activeProvider()).toBe("mock");
  vi.unstubAllEnvs();
});

it("text 없이 max_tokens로 끝나면 한도를 올려 1회 재시도한다", async () => {
  vi.stubEnv("LLM_PROVIDER", "anthropic");
  vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
  const ok = (body: unknown) => ({ ok: true, json: async () => body }) as Response;
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      ok({ content: [{ type: "thinking" }], stop_reason: "max_tokens", usage: { input_tokens: 5, output_tokens: 160 } }),
    )
    .mockResolvedValueOnce(
      ok({ content: [{ type: "text", text: "hi" }], stop_reason: "end_turn", usage: { input_tokens: 5, output_tokens: 3 } }),
    );
  vi.stubGlobal("fetch", fetchMock);
  const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  const { anthropicProvider } = await import("../../src/llm/index");
  const r = await anthropicProvider.complete({
    model: CHAT_MODEL,
    maxTokens: 160,
    messages: [{ role: "user", content: "hi" }],
  });
  expect(r.text).toBe("hi");
  expect(r.usage?.outputTokens).toBe(3);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(JSON.parse(fetchMock.mock.calls[0]![1].body).max_tokens).toBe(160);
  expect(JSON.parse(fetchMock.mock.calls[1]![1].body).max_tokens).toBe(1024);
  expect(JSON.parse(fetchMock.mock.calls[0]![1].body).providerOptions).toBeUndefined();
  expect(errSpy).toHaveBeenCalledOnce();
  errSpy.mockRestore();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("gateway 경로 body에 providerOptions.gateway.order가 ['anthropic']이다", async () => {
  vi.stubEnv("LLM_PROVIDER", "gateway");
  vi.stubEnv("AI_GATEWAY_API_KEY", "gw-test");
  const fetchMock = vi.fn().mockResolvedValueOnce({
    ok: true,
    json: async () => ({ content: [{ type: "text", text: "hi" }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } }),
  } as Response);
  vi.stubGlobal("fetch", fetchMock);
  const { anthropicProvider } = await import("../../src/llm/index");
  await anthropicProvider.complete({ model: CHAT_MODEL, messages: [{ role: "user", content: "hi" }] });
  expect(JSON.parse(fetchMock.mock.calls[0]![1].body).providerOptions.gateway.order).toEqual(["anthropic"]);
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("anthropic 요청 본문: cachePrefix 블록에만 cache_control(1h), 나머지 블록은 없음. usage에 캐시 쓰기 포함", async () => {
  vi.stubEnv("LLM_PROVIDER", "anthropic");
  vi.stubEnv("ANTHROPIC_API_KEY", "sk-test");
  const fetchMock = vi.fn().mockResolvedValueOnce({
    ok: true,
    json: async () => ({
      content: [{ type: "text", text: "hi" }],
      stop_reason: "end_turn",
      usage: { input_tokens: 10, output_tokens: 2, cache_read_input_tokens: 5, cache_creation_input_tokens: 7 },
    }),
  } as Response);
  vi.stubGlobal("fetch", fetchMock);
  const { anthropicProvider } = await import("../../src/llm/index");
  const r = await anthropicProvider.complete({
    model: CHAT_MODEL,
    messages: [
      { role: "system", content: "PREFIX\n\nDYNAMIC", cachePrefix: "PREFIX" },
      { role: "user", content: "hi", cachePrefix: undefined },
    ],
  });
  const body = JSON.parse(fetchMock.mock.calls[0]![1].body);
  expect(body.system).toEqual([
    { type: "text", text: "PREFIX", cache_control: { type: "ephemeral", ttl: "1h" } },
    { type: "text", text: "DYNAMIC" },
  ]);
  expect(body.messages).toEqual([{ role: "user", content: "hi" }]);
  expect(r.usage).toEqual({ inputTokens: 10, outputTokens: 2, cacheReadTokens: 5, cacheWriteTokens: 7 });
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("cachePrefix가 없는 system은 블록 하나, cache_control 없음", async () => {
  const { systemBlocks } = await import("../../src/llm/index");
  expect(systemBlocks([{ role: "system", content: "A" }, { role: "system", content: "B" }])).toEqual([
    { type: "text", text: "A" },
    { type: "text", text: "B" },
  ]);
});

it("estimateCostUsd: 캐시 쓰기는 입력가 2배", async () => {
  const { estimateCostUsd } = await import("../../src/llm/index");
  expect(estimateCostUsd(CHAT_MODEL, { inputTokens: 0, outputTokens: 0, cacheWriteTokens: 1_000_000 })).toBeCloseTo(4);
  expect(estimateCostUsd(CHAT_MODEL, { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 1_000_000 })).toBeCloseTo(2.1);
});
