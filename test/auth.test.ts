import assert from "node:assert/strict";
import { test } from "node:test";
import { apiKeyFrom, settingsFrom } from "../src/auth.ts";

test("settings come from the credential env written at /login", () => {
	const credential = {
		type: "api_key" as const,
		key: "ah-test",
		env: { AXONHUB_BASE_URL: "http://localhost:8090/", AXONHUB_API_FORMAT: "openai-completions" },
	};
	assert.deepEqual(settingsFrom(credential), { root: "http://localhost:8090", format: "openai-completions" });
	assert.equal(apiKeyFrom(credential), "ah-test");
});

test("settings fall back to defaults without env", () => {
	const previous = process.env.AXONHUB_BASE_URL;
	delete process.env.AXONHUB_BASE_URL;
	assert.deepEqual(settingsFrom({ type: "api_key", key: "k" }), {
		root: "http://localhost:8090",
		format: "anthropic-messages",
	});
	if (previous !== undefined) process.env.AXONHUB_BASE_URL = previous;
});

test("missing key means not configured", () => {
	const previous = process.env.AXONHUB_API_KEY;
	delete process.env.AXONHUB_API_KEY;
	assert.equal(apiKeyFrom(undefined), undefined);
	if (previous !== undefined) process.env.AXONHUB_API_KEY = previous;
});
