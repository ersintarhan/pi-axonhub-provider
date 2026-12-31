import {
	anthropicMessagesApi,
	createProvider,
	openAICompletionsApi,
	openAIResponsesApi,
	type Api,
	type Model,
	type RefreshModelsContext,
} from "@earendil-works/pi-ai/compat";
import { apiKeyFrom, axonHubApiKeyAuth, fetchAxonHubModels, settingsFrom } from "./auth.ts";
import { DEFAULT_BASE_URL, DEFAULT_FORMAT, PREFERRED_DEFAULT_MODEL, PROVIDER_ID, PROVIDER_NAME, type Format } from "./constants.ts";
import { toPiModels, type AxonHubModel } from "./models.ts";

/** One provider, three protocols: the API format chosen at /login (or via env) picks the stream impl per model. */
export function createAxonHubProvider() {
	let format: Format = DEFAULT_FORMAT;
	let modelIds: string[] = [];

	return createProvider({
		id: PROVIDER_ID,
		name: PROVIDER_NAME,
		baseUrl: DEFAULT_BASE_URL,
		auth: { apiKey: axonHubApiKeyAuth() },
		models: [],
		// Every model carries its own api format, so this map dispatches per model.
		api: {
			"anthropic-messages": anthropicMessagesApi(),
			"openai-completions": openAICompletionsApi(),
			"openai-responses": openAIResponsesApi(),
		},
		fetchModels: async (context: RefreshModelsContext): Promise<Model<Api>[]> => {
			const settings = settingsFrom(context.credential);
			format = settings.format;
			const apiKey = apiKeyFrom(context.credential);
			if (!apiKey) {
				modelIds = [];
				return [];
			}
			const remote = (await fetchAxonHubModels(settings.root, apiKey, context.signal)) as AxonHubModel[];
			const models = toPiModels(remote, format, settings.root);
			modelIds = models.map((m) => m.id);
			return models;
		},
		// Without this, a provider that resolves to no default makes Pi skip past it during startup discovery.
		getDefaultModelId: () =>
			modelIds.includes(PREFERRED_DEFAULT_MODEL) ? PREFERRED_DEFAULT_MODEL : modelIds[0],
	});
}
