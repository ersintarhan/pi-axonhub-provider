import { DEFAULT_BASE_URL, DEFAULT_FORMAT, FORMATS, type Format } from "./constants.ts";

/** Accepts the server root only; strips trailing slashes and pasted `/v1`, `/anthropic` suffixes (in any order, repeated). */
export function normalizeBaseUrl(input: string | undefined): string {
	let raw = ((input ?? "").trim() || DEFAULT_BASE_URL).replace(/\/+$/, "");
	let previous = "";
	while (raw !== previous) {
		previous = raw;
		raw = raw.replace(/\/(v1|anthropic)$/i, "").replace(/\/+$/, "");
	}
	return raw || DEFAULT_BASE_URL;
}

export function parseFormat(input: string | undefined): Format {
	const value = (input ?? "").trim();
	return (FORMATS as readonly string[]).includes(value) ? (value as Format) : DEFAULT_FORMAT;
}

/** Pi appends the protocol path itself, so only non-Anthropic formats get `/v1`. */
export function modelBaseUrl(root: string, format: Format): string {
	return format === "anthropic-messages" ? root : root + "/v1";
}

export function modelsUrl(root: string): string {
	return root + "/v1/models?include=all";
}
