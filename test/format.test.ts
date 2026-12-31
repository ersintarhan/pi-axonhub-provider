import assert from "node:assert/strict";
import { test } from "node:test";
import { modelBaseUrl, modelsUrl, normalizeBaseUrl, parseFormat } from "../src/format.ts";

test("normalizeBaseUrl strips trailing slashes and pasted protocol suffixes", () => {
	assert.equal(normalizeBaseUrl("http://localhost:8090/"), "http://localhost:8090");
	assert.equal(normalizeBaseUrl("http://localhost:8090/v1"), "http://localhost:8090");
	assert.equal(normalizeBaseUrl("http://localhost:8090/anthropic/"), "http://localhost:8090");
	// stacked suffixes, e.g. a pasted anthropic endpoint
	assert.equal(normalizeBaseUrl("https://h/anthropic/v1"), "https://h");
	assert.equal(normalizeBaseUrl("https://h/v1/anthropic/v1/"), "https://h");
	assert.equal(normalizeBaseUrl(""), "http://localhost:8090");
});

test("parseFormat defaults to anthropic-messages", () => {
	assert.equal(parseFormat("anthropic-messages"), "anthropic-messages");
	assert.equal(parseFormat("openai-completions"), "openai-completions");
	assert.equal(parseFormat("openai-responses"), "openai-responses");
	assert.equal(parseFormat("garbage"), "anthropic-messages");
	assert.equal(parseFormat(undefined), "anthropic-messages");
});

test("modelBaseUrl only adds /v1 for OpenAI protocols", () => {
	assert.equal(modelBaseUrl("https://h", "anthropic-messages"), "https://h");
	assert.equal(modelBaseUrl("https://h", "openai-completions"), "https://h/v1");
	assert.equal(modelBaseUrl("https://h", "openai-responses"), "https://h/v1");
});

test("modelsUrl asks for full card metadata", () => {
	assert.equal(modelsUrl("https://h"), "https://h/v1/models?include=all");
});
