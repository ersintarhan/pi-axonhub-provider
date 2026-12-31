import type { Api, Model } from "@earendil-works/pi-ai/compat";
import { PROVIDER_ID, type Format } from "./constants.ts";
import { modelBaseUrl } from "./format.ts";

/** Raw entry from AxonHub `GET /v1/models?include=all`. */
export interface AxonHubModel {
	id: string;
	name?: string;
	owned_by?: string;
	description?: string;
	type?: string;
	context_length?: number;
	max_output_tokens?: number;
	capabilities?: { vision?: boolean; tool_call?: boolean; reasoning?: boolean };
	modalities?: { input?: string[]; output?: string[] };
	pricing?: { input?: number; output?: number; cache_read?: number; cache_write?: number; currency?: string; unit?: string };
}

/**
 * AxonHub does not expose per-model thinking levels on /v1/models, so expose what the
 * Claude-style adaptive effort ladder accepts: minimal is hidden, xhigh/max opt-in.
 */
export const THINKING_LEVEL_MAP = {
	minimal: null,
	low: "low",
	medium: "medium",
	high: "high",
	xhigh: "xhigh",
	max: "max",
} as const;

/** Trace/thread affinity: Pi's session id goes out as `x-session-id`, which AxonHub uses as trace id. */
export function compatFor(format: Format): Record<string, unknown> {
	switch (format) {
		case "anthropic-messages":
			return { sendSessionAffinityHeaders: true, sessionAffinityFormat: "openrouter", forceAdaptiveThinking: true };
		case "openai-completions":
			return { sendSessionAffinityHeaders: true, sessionAffinityFormat: "openrouter", supportsReasoningEffort: true };
		case "openai-responses":
			return { sessionAffinityFormat: "openrouter" };
	}
}

function positive(value: number | undefined): number | undefined {
	return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;
}

function rate(value: number | undefined): number {
	return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

export function toPiModel(remote: AxonHubModel, format: Format, root: string): Model<Api> {
	const reasoning = remote.capabilities?.reasoning === true;
	const vision = remote.capabilities?.vision === true || (remote.modalities?.input ?? []).includes("image");
	const contextWindow = positive(remote.context_length) ?? 128_000;
	const maxTokens = Math.min(positive(remote.max_output_tokens) ?? 32_000, contextWindow);
	const model: Record<string, unknown> = {
		id: remote.id,
		name: remote.name?.trim() || remote.id,
		api: format,
		provider: PROVIDER_ID,
		baseUrl: modelBaseUrl(root, format),
		reasoning,
		input: vision ? ["text", "image"] : ["text"],
		cost: {
			input: rate(remote.pricing?.input),
			output: rate(remote.pricing?.output),
			cacheRead: rate(remote.pricing?.cache_read),
			cacheWrite: rate(remote.pricing?.cache_write),
		},
		contextWindow,
		maxTokens,
		compat: compatFor(format),
	};
	if (reasoning) model.thinkingLevelMap = { ...THINKING_LEVEL_MAP };
	return model as unknown as Model<Api>;
}

/** Chat models only; non-chat entries (embeddings, image, rerank) are not Pi chat models. */
export function toPiModels(remote: AxonHubModel[], format: Format, root: string): Model<Api>[] {
	return remote
		.filter((m) => typeof m.id === "string" && m.id.length > 0 && (m.type ?? "chat") === "chat")
		.map((m) => toPiModel(m, format, root));
}
