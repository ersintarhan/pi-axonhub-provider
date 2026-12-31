import type { Credential, RefreshModelsContext } from "@earendil-works/pi-ai/compat";
import { DEFAULT_BASE_URL, DEFAULT_FORMAT, ENV_API_KEY, ENV_BASE_URL, ENV_FORMAT, type Format } from "./constants.ts";
import { modelBaseUrl, modelsUrl, normalizeBaseUrl, parseFormat } from "./format.ts";

export interface AxonHubSettings {
	root: string;
	format: Format;
}

function envOf(credential: Credential | undefined): Record<string, string> {
	return credential?.type === "api_key" && credential.env ? credential.env : {};
}

function read(name: string, credential: Credential | undefined): string | undefined {
	const fromCredential = envOf(credential)[name];
	return typeof fromCredential === "string" && fromCredential !== "" ? fromCredential : process.env[name];
}

/** /login stores base URL and format in the credential env, so a re-login reconfigures without editing files. */
export function settingsFrom(credential: Credential | undefined): AxonHubSettings {
	return {
		root: normalizeBaseUrl(read(ENV_BASE_URL, credential)),
		format: parseFormat(read(ENV_FORMAT, credential)),
	};
}

export function apiKeyFrom(credential: Credential | undefined): string | undefined {
	if (credential?.type === "api_key" && credential.key) return credential.key;
	return process.env[ENV_API_KEY] || undefined;
}

/** `GET /v1/models?include=all` — the key's allowed models with card metadata (context, pricing, capabilities). */
export async function fetchAxonHubModels(
	root: string,
	apiKey: string,
	signal?: AbortSignal,
): Promise<unknown[]> {
	const res = await fetch(modelsUrl(root), {
		headers: { Authorization: "Bearer " + apiKey, Accept: "application/json" },
		signal,
	});
	if (!res.ok) {
		const body = await res.text().catch(() => "");
		throw new Error("AxonHub model list failed: " + res.status + " " + body.slice(0, 200));
	}
	const body = (await res.json()) as { data?: unknown };
	return Array.isArray(body.data) ? body.data : [];
}

const VERIFY_ATTEMPTS = 3;

export function axonHubApiKeyAuth() {
	return {
		name: "AxonHub API key",
		login: async (interaction: {
			signal: AbortSignal;
			prompt: (prompt: { type: string; message: string; placeholder?: string; options?: { id: string; label: string; description?: string }[]; default?: string }) => Promise<string>;
			notify: (event: { type: string; message?: string }) => void;
		}) => {
			interaction.signal.throwIfAborted();
			interaction.notify({ type: "info", message: "AxonHub setup: protocol, server URL, then API key." });
			const format = await interaction.prompt({
				type: "select",
				message: "API format",
				options: [
					{ id: "anthropic-messages", label: "Anthropic Messages (recommended)", description: "/v1/messages — most AxonHub channels expose an Anthropic endpoint" },
					{ id: "openai-completions", label: "OpenAI Chat Completions", description: "/v1/chat/completions" },
					{ id: "openai-responses", label: "OpenAI Responses", description: "/v1/responses" },
				],
				default: DEFAULT_FORMAT,
			});
			interaction.signal.throwIfAborted();
			const rootInput = await interaction.prompt({ type: "text", message: "Server URL", placeholder: DEFAULT_BASE_URL });
			interaction.signal.throwIfAborted();
			const root = normalizeBaseUrl(rootInput);
			const parsedFormat = parseFormat(format);

			let apiKey = "";
			for (let attempt = 1; attempt <= VERIFY_ATTEMPTS; attempt++) {
				apiKey = (await interaction.prompt({ type: "secret", message: "AxonHub API key" })).trim();
				interaction.signal.throwIfAborted();
				if (!apiKey) throw new Error("No API key entered");
				try {
					await fetchAxonHubModels(root, apiKey, interaction.signal);
					break;
				} catch (error) {
					const message = error instanceof Error ? error.message : String(error);
					const rejected = message.includes(" 401 ") || message.includes(" 403 ");
					if (!rejected || attempt === VERIFY_ATTEMPTS) throw error;
					interaction.notify({ type: "info", message: "Key rejected (" + message.slice(0, 120) + "). Try again." });
				}
			}

			return {
				type: "api_key" as const,
				key: apiKey,
				env: { [ENV_BASE_URL]: root, [ENV_FORMAT]: parsedFormat },
			};
		},
		resolve: async (input: { credential?: Credential }) => {
			const credential = input.credential;
			const key = apiKeyFrom(credential);
			if (!key) return undefined;
			const { root, format } = settingsFrom(credential);
			return {
				auth: { apiKey: key, baseUrl: modelBaseUrl(root, format) },
				env: { [ENV_BASE_URL]: root, [ENV_FORMAT]: format },
				source: "stored credential",
			};
		},
	};
}

export function refreshContextSettings(context: RefreshModelsContext): AxonHubSettings {
	return settingsFrom(context.credential);
}
