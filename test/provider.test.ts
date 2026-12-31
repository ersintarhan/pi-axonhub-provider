import assert from "node:assert/strict";
import { test } from "node:test";
import { createAxonHubProvider } from "../src/provider.ts";

const published = [
	{ id: "claude-fable-5-2", api: "anthropic-messages", provider: "axonhub", type: "chat" },
	{ id: "developer", api: "anthropic-messages", provider: "axonhub", type: "chat" },
];

function publishTo(provider: any, models: any[]) {
	return provider.refreshModels({
		stored: { models, checkedAt: Date.now() },
		allowNetwork: false,
		force: false,
		signal: new AbortController().signal,
		publish: async (publication: any) => {
			publication.update?.();
			return true;
		},
	});
}

test("cold start (catalog restored offline, fetchModels never runs) still defaults to developer", async () => {
	const provider = createAxonHubProvider();
	await publishTo(provider, published);
	assert.deepEqual(provider.getModels().map((m: any) => m.id), ["claude-fable-5-2", "developer"]);
	assert.equal(provider.getDefaultModelId?.(), "developer");
});

test("default falls back to the first catalog model when developer is absent", async () => {
	const provider = createAxonHubProvider();
	await publishTo(provider, [published[0]]);
	assert.equal(provider.getDefaultModelId?.(), "claude-fable-5-2");
});

test("empty catalog yields no default", () => {
	assert.equal(createAxonHubProvider().getDefaultModelId?.(), undefined);
});
