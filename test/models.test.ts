import assert from "node:assert/strict";
import { test } from "node:test";
import { compatFor, THINKING_LEVEL_MAP, toPiModel, toPiModels, type AxonHubModel } from "../src/models.ts";

const remote: AxonHubModel = {
	id: "developer",
	name: "Mespila Developer",
	type: "chat",
	context_length: 400000,
	max_output_tokens: 128000,
	capabilities: { vision: true, tool_call: true, reasoning: true },
	modalities: { input: ["text", "image"], output: ["text"] },
	pricing: { input: 1, output: 5, cache_read: 0.05, cache_write: 1.25, unit: "per_1m_tokens", currency: "USD" },
};

test("toPiModel maps card metadata to a Pi model", () => {
	const m = toPiModel(remote, "anthropic-messages", "http://localhost:8090");
	assert.equal(m.id, "developer");
	assert.equal(m.name, "Mespila Developer");
	assert.equal(m.api, "anthropic-messages");
	assert.equal(m.provider, "axonhub");
	assert.equal(m.baseUrl, "http://localhost:8090");
	assert.equal(m.reasoning, true);
	assert.deepEqual(m.input, ["text", "image"]);
	assert.equal(m.contextWindow, 400000);
	assert.equal(m.maxTokens, 128000);
	assert.deepEqual(m.cost, { input: 1, output: 5, cacheRead: 0.05, cacheWrite: 1.25 });
	assert.deepEqual(m.thinkingLevelMap, { ...THINKING_LEVEL_MAP });
	assert.deepEqual(m.compat, compatFor("anthropic-messages"));
});

test("compat carries trace affinity and format-specific flags", () => {
	assert.deepEqual(compatFor("anthropic-messages"), {
		sendSessionAffinityHeaders: true,
		sessionAffinityFormat: "openrouter",
		forceAdaptiveThinking: true,
	});
	assert.deepEqual(compatFor("openai-completions"), {
		sendSessionAffinityHeaders: true,
		sessionAffinityFormat: "openrouter",
		supportsReasoningEffort: true,
	});
	assert.deepEqual(compatFor("openai-responses"), { sessionAffinityFormat: "openrouter" });
});

test("openai formats get /v1 base url, anthropic does not", () => {
	assert.equal(toPiModel(remote, "openai-completions", "https://h").baseUrl, "https://h/v1");
	assert.equal(toPiModel(remote, "openai-responses", "https://h").baseUrl, "https://h/v1");
});

test("non-reasoning model gets no thinkingLevelMap and text-only input", () => {
	const m = toPiModel(
		{ id: "plain", capabilities: { vision: false, reasoning: false }, modalities: { input: ["text"] } },
		"anthropic-messages",
		"https://h",
	);
	assert.equal(m.reasoning, false);
	assert.equal(m.thinkingLevelMap, undefined);
	assert.deepEqual(m.input, ["text"]);
	assert.equal(m.contextWindow, 128000);
	assert.equal(m.maxTokens, 32000);
});

test("maxTokens never exceeds contextWindow", () => {
	const m = toPiModel({ id: "tiny", context_length: 8192, max_output_tokens: 32000 }, "anthropic-messages", "https://h");
	assert.equal(m.maxTokens, 8192);
});

test("pricing in an unknown unit/currency is dropped instead of being treated as USD per million", () => {
	const perThousand = toPiModel(
		{ id: "p", pricing: { input: 0.001, output: 0.002, unit: "per_1k_tokens", currency: "USD" } },
		"anthropic-messages",
		"https://h",
	);
	assert.deepEqual(perThousand.cost, { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
	const eur = toPiModel(
		{ id: "p", pricing: { input: 1, output: 2, unit: "per_1m_tokens", currency: "EUR" } },
		"anthropic-messages",
		"https://h",
	);
	assert.deepEqual(eur.cost, { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
});

test("toPiModels drops non-chat models and malformed entries", () => {
	const models = toPiModels(
		[remote, null, undefined, 42, "nope", {}, { id: "" }, { id: "text-embedding-v3", type: "embedding" }, { id: "qwen3-rerank", type: "rerank" }],
		"anthropic-messages",
		"https://h",
	);
	assert.deepEqual(models.map((m) => m.id), ["developer"]);
});
