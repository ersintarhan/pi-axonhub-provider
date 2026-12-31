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
import { DEFAULT_BASE_URL, PREFERRED_DEFAULT_MODEL, PROVIDER_ID, PROVIDER_NAME } from "./constants.ts";
import { toPiModels, type AxonHubModel } from "./models.ts";

/** One provider, three protocols: the API format chosen at /login (or via env) picks the stream impl per model. */
export function createAxonHubProvider() {
	const provider = createProvider({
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
			const apiKey = apiKeyFrom(context.credential);
			if (!apiKey) return [];
			const remote = (await fetchAxonHubModels(settings.root, apiKey, context.signal)) as AxonHubModel[];
			return toPiModels(remote, settings.format, settings.root);
		},
	});

	// Read the catalog instead of tracking ids ourselves: on a cold start `fetchModels` never runs,
	// the models come from the persisted models-store.
	return {
		...provider,
		getDefaultModelId: () => {
			const ids = provider.getModels().map((model) => model.id);
			return ids.includes(PREFERRED_DEFAULT_MODEL) ? PREFERRED_DEFAULT_MODEL : ids[0];
		},
	};
}
