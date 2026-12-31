import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { createAxonHubProvider } from "../src/provider.ts";

export default function axonHubProvider(pi: ExtensionAPI): void {
	pi.registerProvider(createAxonHubProvider());
}
