export const PROVIDER_ID = "axonhub";
export const PROVIDER_NAME = "AxonHub";
export const DEFAULT_BASE_URL = "http://localhost:8090";

/** AxonHub wire protocols. `anthropic-messages` is the default: most channels expose an Anthropic endpoint. */
export const FORMATS = ["anthropic-messages", "openai-completions", "openai-responses"] as const;
export type Format = (typeof FORMATS)[number];
export const DEFAULT_FORMAT: Format = "anthropic-messages";

export const ENV_BASE_URL = "AXONHUB_BASE_URL";
export const ENV_FORMAT = "AXONHUB_API_FORMAT";
export const ENV_API_KEY = "AXONHUB_API_KEY";

export const PREFERRED_DEFAULT_MODEL = "developer";
