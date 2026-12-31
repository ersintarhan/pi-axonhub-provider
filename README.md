# pi-axonhub-provider

AxonHub provider for [Pi](https://github.com/badlogic/pi-mono): one provider, dynamic model discovery from the gateway, and `/login` that picks the API format + server URL.

## Why

AxonHub is an LLM gateway in front of many channels. Pointing Pi at it used to need a hand-written `models.json` block per endpoint, and each endpoint differed in base path (`/v1` vs none) and affinity headers. This extension registers a native dynamic provider instead:

- **Dynamic models** — `GET /v1/models?include=all` at refresh time; Pi persists the catalog and restores it offline. Only the key's allowed (enabled) models show up, so narrowing the list in AxonHub narrows Pi's picker.
- **One `/login`** — prompts for **API format → server URL → API key**, verifies the key against `/v1/models`, and stores everything in `auth.json` (`type: api_key`, `env: { AXONHUB_BASE_URL, AXONHUB_API_FORMAT }`).
- **Three protocols** — `anthropic-messages` (default), `openai-completions`, `openai-responses`. Models are tagged with the chosen `api`, so AxonHub routes them to each channel's matching endpoint (only channels without an Anthropic endpoint get converted).
- **Trace affinity** — every model carries the compat flags that send Pi's session id as `x-session-id`, which AxonHub uses as the trace / sticky-routing id, so a session stays on one channel and one trace.
- **Thinking levels** — `capabilities.reasoning` → `reasoning: true` with a `thinkingLevelMap` (`minimal` hidden, `xhigh`/`max` opt-in). On Anthropic format, `forceAdaptiveThinking` makes `xhigh`/`max` go out as `output_config.effort` instead of being clamped.
- **Costs / limits** — context window, max output, pricing and vision come from the AxonHub model card.

## Install

```bash
pi install ./path/to/pi-axonhub-provider   # local checkout
pi -e /path/to/pi-axonhub-provider          # one-off, no settings change
```

Then `/login` → pick **AxonHub** → choose format, URL, key.

Remove the old `axonhub` block from `~/.pi/agent/models.json` first; a `models.json` provider overrides this one.

## Configuration

`/login` is the normal path. Env vars override when no credential env is stored:

| Var | Default | Meaning |
|---|---|---|
| `AXONHUB_API_KEY` | — | ambient key fallback |
| `AXONHUB_BASE_URL` | `http://localhost:8090` | server root; `/v1` and `/anthropic` suffixes are stripped |
| `AXONHUB_API_FORMAT` | `anthropic-messages` | one of the three formats |

## Layout

```
extensions/axonhub.ts   entry: registers the provider
src/provider.ts         createProvider wiring (streams per format, fetchModels)
src/auth.ts             /login flow, settings from credential env, /v1/models fetch
src/models.ts           AxonHub card -> Pi model (compat flags, thinking map, cost)
src/format.ts           base URL / format parsing
test/                   node:test unit tests
```

## Tests

```bash
npm test
```

Uses `node --test` with TypeScript type stripping (Node 22.6+; no build step).
