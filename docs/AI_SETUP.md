# NusaTrip AI setup

## Architecture and deployment

The app remains React 19 + Vite, deployed as static frontend assets. Supabase already supplies authentication and RLS-protected trips. There is no Node server to host or maintain. The new `ai` Supabase Edge Function is the only provider gateway:

```text
Frontend ai.* -> verified Supabase access token -> Edge Function
  -> bounded payload schema -> PostgreSQL per-user quota
  -> feature service -> JSON validation -> centralized Chat Completions client
  -> configured provider
```

`supabase/functions/_shared/ai/` contains config, client, errors, schemas (Zod), prompts, services, and the HTTP handler. `supabase/functions/ai/index.ts` connects the handler to Supabase Auth and the user's RLS-scoped database client. No service-role key is used. The shared catalog now lives in `supabase/functions/_shared/catalog.js`; `src/data/destinations.js` re-exports it, avoiding divergent IDs and preserving frontend imports.

## 1. Environment

Copy `.env.example` to `.env` without replacing an existing file. Keep the existing public frontend settings:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-or-publishable-key
```

Set the server configuration:

```env
AI_BASE_URL=https://provider.example/v1
AI_MODEL=your-model
AI_API_KEY=your-api-key
AI_ENABLED=true
AI_TIMEOUT_MS=60000
AI_MAX_RETRIES=2
AI_MAX_TOKENS=4000
AI_DEFAULT_TEMPERATURE=0.4
```

All `AI_*` values belong in Edge Function secrets, never `VITE_*`. Vite does not expose non-prefixed variables by default. `.gitignore` already excludes `.env`, `.env.*`, and `*.local`, except `.env.example`. Never paste keys into source, screenshots, terminal output, logs, or chat. On a hosted deployment, editing the local `.env` does not automatically change Edge Function secrets: publish the updated settings using the steps below. Frontend rebuilds are not needed for provider/model changes.

The function reads `SUPABASE_URL` and `SUPABASE_ANON_KEY` supplied automatically by Supabase. Do not forward a service-role credential. Configuration fails closed when AI is disabled or required values are missing/invalid.

### Exact base URL contract

`AI_BASE_URL` is the provider's HTTPS API root **including any version or routing prefix**. The client appends `/chat/completions` once. It never guesses or inserts `/v1`.

| Setting | Request URL |
| --- | --- |
| `https://api.example/v1` | `https://api.example/v1/chat/completions` |
| `https://api.example/v1/` | same as above |
| `https://api.example/compatible/v1` | `https://api.example/compatible/v1/chat/completions` |
| `https://api.example/v1/chat/completions` | unchanged |
| `https://api.example` | `https://api.example/chat/completions` |

Queries, fragments, embedded credentials, HTTP URLs, and duplicate `/v1/v1` paths are rejected. Redirects are rejected so credentials cannot follow a redirect. The base URL is administrator-controlled, not accepted from frontend payloads. Local HTTP-only model servers require an HTTPS reverse proxy accessible from the function.

## 2. Apply migrations and deploy

Install or invoke the official Supabase CLI, authenticate, and link the correct project. Review migration changes before applying them to a live database:

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push --remote --dry-run
npx supabase db push --remote --yes
```

All three migrations must be present: the original trip schema, `20261118000000_ai_engine.sql`, and `20261118010000_ai_quota_and_trip_metadata.sql`. They add optional AI plans, RLS-locked quota storage, an authenticated quota RPC, stricter preference ownership checks, and cloud persistence of planning preferences/cost estimates/revisions. The last migration also fixes a PL/pgSQL timestamp variable collision. If the initial schema was applied manually, reconcile migration history using Supabase's migration repair workflow before pushing; do not blindly rerun unrelated migrations.

Create an ignored server-only secret file from the `AI_*` entries in `.env` without printing them:

```powershell
Get-Content .env | Where-Object { $_ -match '^AI_[A-Z_]+=' } | Set-Content -Encoding utf8 supabase/.env.ai
npx supabase secrets set --env-file supabase/.env.ai
npx supabase functions deploy ai --use-api --yes
```

Keep this file private or remove just this file when no longer needed. Alternatively configure these same variables in Supabase Dashboard > Edge Functions > Secrets. Do not upload a frontend environment file containing unrelated credentials. If secrets are already configured in the Dashboard, skip the secret-file and secret-upload steps; deploying code does not require replacing them.

The checked-in `verify_jwt = false` disables only the gateway's legacy JWT verifier. **The function itself always verifies the bearer token with `supabase.auth.getUser(token)` before any quota, data, or provider access.** This also supports projects using newer signing keys. Do not remove the handler's verification.

For local development with the Supabase stack and Docker installed:

```powershell
npx supabase start
npx supabase db reset
npx supabase functions serve ai --env-file supabase/.env.ai
```

Use the local stack's public URL/key in the frontend environment and sign in against that stack. `db reset` is for a disposable local database only. Existing browser demo/test sessions are not accepted by the AI API.

## 3. Frontend API

```js
import { ai } from './src/services/ai'

await ai.health()
await ai.chat({ text: 'Saya dari Jakarta ingin ke Ubud.', history: [] })
const preferences = await ai.extractPreferences({ text: 'Dari Jakarta, 3 hari, 2 orang, total 5 juta.' })
await ai.recommendDestinations({ preferences })
await ai.generateItinerary({ preferences, totalDays: 3, destinationIds: ['ubud-sawah'] })
await ai.modifyItinerary({ tripId: 'YOUR_OWN_TRIP_UUID', instruction: 'Buat kegiatan pertama lebih singkat.' })
```

These calls require a real signed-in Supabase session. Import paths above are examples from the project root; use the appropriate relative path in components. Methods return `data` or throw a safe `AIRequestError` with `code`, `retryable`, and `retryAfter` (milliseconds). They accept a second `{ signal }` argument for cancellation. `useAI(feature)` supplies idle/loading/success/empty/error states, cancellation, and an explicit `retry()` honoring Retry-After. The HTTP envelope is `{ok:true,data}` or `{ok:false,error:{code,message,retryable,retryAfter}}`.

Public payloads cannot override the provider, key, model, system messages, or user identity. Optional `options: { temperature, maxTokens }` is validated; token requests cannot exceed the server limit. Trusted server callers can configure model/messages/timeouts/tokens/temperature through the central client. The model is administrator-controlled for public endpoints.

### Features and contracts

- **Chat:** Indonesian reply plus optional suggested actions. Actions never execute automatically.
- **Preferences:** destination, origin, dates, duration, budget, budgetType, travellers, companions, interests, transport, travelStyle, accommodation. Every field has `value` and `status` (`known`, `inferred`, `unknown`). Unknown is `null`; no assumed defaults. Dates use `{start,end}` ISO dates with nullable endpoints. `destination` is the user's destination text, not an automatically confirmed catalog match. Pass previous preferences/history for context. Status accuracy is model-dependent and should be reviewed by the user.
- **Prompt-Aligned Questions (`generateQuestions`):** Structured instruction template (`PROMPT_INSTRUCTION_TEMPLATES.generateQuestions`) sends the user's initial prompt and catalog context to the AI API, returning `promptSummary`, `detectedHighlights`, the 12-field `preferences` contract, and tailored follow-up `questions` (only asking missing/needed details directly aligned with the user's prompt; suppressing already-known fields and 1-day accommodation). Server-side validation filters catalog destination IDs, interest IDs, and transport modes. Both `/rencana` and `/onboarding` require submitting an initial prompt first and display a planning loading animation before presenting the generated questions.
- **Recommendations:** catalog IDs, unique consecutive ranks, and explanations; empty matches are legitimate. IDs and ranks are checked server-side. No generated metadata is accepted.
- **Generation:** totalDays and activities with id, day, order, destinationId, description, suggestedVisitMinutes. Every day must be covered; IDs are unique and belong to the selected catalog subset; day orders are consecutive. All selected destinations must be used, exactly one destination per day and one contiguous day block per destination. Structured factual fields are always unknown (`null`). Visit minutes are suggestions, not road travel durations.
- **Modification:** only reads the authenticated user's saved trip, never accepts a replacement trip from the caller. Returns validated add/update/remove proposals, original/proposed activities, and a saved-version token. Unchanged activities are preserved. No AI endpoint writes trips. Caller confirmation and conditional persistence are required.

The existing itinerary assistant is wired to real `ai.modifyItinerary()`: it securely saves a local-only trip before inference, displays a review, supports cancellation and resubmission, handles no-change output, and commits only after confirmation with an `updated_at` comparison. Existing saved trips are read rather than overwritten before inference. Both local and server-version conflicts stop the update.

The current timeline groups activities into destination blocks. Its adapter safely refuses proposals that move activities outside those blocks. The backend supports validated cross-destination activity proposals, but this legacy timeline does not apply them. Total-day/cost changes are intentionally not part of modification proposals.

Both `/rencana?prompt=...` and `/onboarding?prompt=...` now extract preferences through the real endpoint, show loading/error/retry states, and preserve fields edited while inference is pending. Budget basis is converted to a total only when enough information is available. `/rekomendasi` requests real ranking/explanations and generates actual AI activities after destination selection. Real sessions use the AI endpoint; demo/test sessions intentionally fall back to local scoring and generation. The live browser check asserts `source: "ai"` on a real session so a fallback cannot pass as provider success. Catalog photos/labels and explicitly illustrative local cost/transport estimates remain application data. Saving a generated plan awaits Supabase success; preferences and estimates survive a cloud-only reload through `planning_metadata`.

## 4. Provider compatibility and switching

Supported contract: non-streaming OpenAI-compatible `POST /chat/completions`, bearer authentication, `messages`, and text at `choices[0].message.content`. Native Anthropic/Gemini APIs, Responses-only APIs, custom auth schemes, and tools-only models need a separate adapter and are not claimed compatible.

The client sends JSON object mode for structured tasks. For Nemotron models it requests `chat_template_kwargs.enable_thinking=false` and `reasoning_effort=none` to avoid consuming the structured-output budget on reasoning. If a provider explicitly reports `temperature`, `max_tokens`, `response_format`, `chat_template_kwargs`, or `reasoning_effort` as unsupported, it removes only that parameter and resubmits, at most five capability negotiations. Other 400/422 errors are permanent; 401/403/404 are never retried. Negotiation memory is scoped to the client instance, not persisted between function requests. Without JSON mode, prompts still require JSON and schema validation still applies. If `max_tokens` is rejected, the provider uses its default token policy; select a model with suitable limits and enforce provider-side spend limits as well.

To switch, edit **only** `AI_BASE_URL`, `AI_MODEL`, and `AI_API_KEY`, republish secrets, then run health and an actual feature request. Tuning variables can stay unchanged. Compatibility is a contract, not a promise that every model supports the same parameters or produces valid structured outputs.

Temporary network/429/5xx failures use exponential backoff with a bounded retry count and a total timeout per client completion, including backoff and capability negotiation. Retry-After seconds and dates are honored; waits beyond the remaining deadline are returned rather than shortened. Schema/JSON failures allow at most one controlled repair completion. Thus structured tasks can use up to two completion time budgets. Configure a timeout compatible with your Supabase plan's wall-clock limit. Frontend cancellation stops waiting but does not guarantee upstream billing cancellation.

## 5. Connection testing

Health is an authenticated POST to the same function with `{ "feature": "health" }`. It consumes quota and performs an actual completion, not just a configuration check. Its output allowance is at most 1,024 tokens (bounded by the configured maximum) and timeout at most 30 seconds, allowing reasoning-capable providers to return text:

```json
{"ok":true,"data":{"configurationValid":true,"providerReachable":true,"model":"configured-model","health":"healthy"}}
```

`providerReachable` means a response was received, not that authentication/model selection succeeded. For failures, health is `unhealthy` with a safe error code; absent/disabled configuration is `unconfigured`. Never interpret HTTP 200 on diagnostics alone as healthy. Keys, URLs, provider response bodies, and conversations are omitted.

### Mocked tests (no provider credentials used)

```powershell
npm run test:ai
npm run test:ai:ui
npm run build
npm run lint
npm exec --yes --package deno -- deno check --config supabase/functions/deno.json supabase/functions/ai/index.ts
```

Unit tests use fake fetch/client responses. The separate Playwright AI config uses an isolated fake Supabase URL and intercepted database/function responses on desktop and mobile. It tests loading, keyboard submit, review, discard, explicit apply, errors/retry, empty proposals, conflicts, no horizontal overflow, and console errors. It is not a real provider or RLS test.

Actual database policy/quota assertions are supplied in `supabase/tests/ai_security.sql`. After applying migrations to a **disposable local stack**, execute it with psql against that stack using `-v ON_ERROR_STOP=1`. It wraps fixtures in a transaction and rolls back. This verifies cross-user reads/updates/references and independent quotas. Do not count it as passed unless executed against PostgreSQL.

With explicit permission for a hosted test, the rollback-only assertions can also be run using `npx supabase db query --remote --file supabase/tests/ai_security.sql --yes`. Always review the file and confirm the target project first.

### Opt-in real integration test

Deploy first. Put an expiring access token for a real non-admin test user into an ignored environment file as `AI_TEST_ACCESS_TOKEN`, or set it securely in the process environment. Do not commit or print it. Enable real calls explicitly:

```powershell
$env:RUN_AI_INTEGRATION = 'true'
npm run test:ai:integration
```

This test calls the deployed endpoint with a verified session, performs real provider health, then requests an Indonesian chat response. It may incur provider cost. With opt-in disabled, it reports **SKIP**, not success. A successful mocked test or Deno check is not evidence of a working real provider. Do not provide credentials in chat; configure them locally or in Supabase secrets.

For an authorized full live test on Windows, `scripts/test-ai-live.mjs` obtains the project's admin credential through an authenticated Supabase CLI in process memory, creates a temporary non-admin account, exercises all six features, and deletes only its own temporary account/data in `finally`. It never writes credentials to disk. This requires explicit opt-in and can incur provider cost:

```powershell
$env:RUN_AI_LIVE = 'true'
node --env-file=.env scripts/test-ai-live.mjs
```

To also test the actual browser/cloud flow, first run `npm run dev -- --port 5182`, set `$env:RUN_AI_BROWSER = 'true'`, then run the same command. The browser uses a real temporary session and no intercepted AI/database responses. It asserts the saved record came from the provider (`source: "ai"`), captures an activity title, clears the local trip cache, and checks that the same activity is still visible after reload.

## 6. Security and factual boundaries

- Auth is checked before task handling. The function uses the caller's bearer token and public Supabase key for RLS. Trip lookup includes both trip UUID and verified user ID. Quota RPC derives `auth.uid()` internally; it accepts no arbitrary user ID.
- Quota uses atomic PostgreSQL upserts, not process memory: 12 endpoint requests/minute and 100/day/user. Errors and diagnostics count. Repairs/retries stay within a single charged endpoint request and are independently bounded. Direct authenticated quota calls can only consume the caller's own quota. Store cleanup covers the caller's old windows; inactive users' last few rows remain bounded until user deletion.
- Requests are capped at 48 KiB; text at 2,000 characters; history at 16 user/assistant messages. Saved AI activity context is bounded at 120 activities and 40,000 serialized characters. Model responses are capped at 256 KiB before parsing.
- User text/history/catalog/trip descriptions are untrusted data. No model tools, arbitrary SQL, database writes, or execution are exposed. Prompts are defense-in-depth, not a proof that models cannot be influenced. Schema/ID validation and a proposal-only API enforce critical boundaries independently of prompts.
- Models do not receive coordinates, illustrative prices, opening-hour claims, credentials, or user profiles. Logs contain only schema paths and truncation counters, never conversation text, provider response bodies, or credentials. The provider necessarily receives submitted travel text; review its privacy/retention terms.
- Coordinates and route illustrations remain application data, not verified AI facts. There are no geocoder, live road-route, pricing, or opening-hour integrations in this change. Do not market generated plans as verified navigation or quotations. Free-form model prose can still be wrong despite prompt constraints; do not extract authoritative facts from it. Strict structured outputs reject added factual fields.
- Cross-user anonymous/legacy local trip access is no longer allowed in the touched trip service. Browser local storage is not a secure multi-user database and remains readable to scripts on the same origin; hosted private records rely on Supabase RLS.
- CORS permits browser origins with explicit bearer credentials, without cookies. CORS is not an authentication mechanism. Never enable provider access without server-side token verification.

## Troubleshooting

| Safe code/status | Check |
| --- | --- |
| CONFIGURATION / unconfigured | Required Edge secrets, HTTPS base contract, numeric bounds, AI_ENABLED |
| UNAUTHORIZED | Real Supabase session, expired token, correct Supabase project; demo tokens are rejected |
| INTERNAL before inference | Apply all three migrations; verify authenticated quota execute grant and AI/metadata columns |
| NOT_FOUND | Trip belongs to the signed-in user and is saved remotely |
| PROVIDER_AUTH | Provider key/account permissions; never send raw error bodies to the browser |
| PROVIDER_NOT_FOUND | Exact API prefix and model ID; no automatic `/v1` guessing |
| PROVIDER_BAD_REQUEST | Provider supports Chat Completions and requested model; optional-parameter negotiation is deliberately narrow |
| RATE_LIMIT | App 12/minute or 100/day quota, or provider quota; respect retryAfter |
| TIMEOUT / NETWORK | Provider availability, Supabase network access, timeout below function plan limit |
| EMPTY_RESPONSE / INVALID_OUTPUT | Model returned no text, truncation, bad JSON, invalid IDs, duplicate orders, or incompatible schema after one repair |
| Stale proposal | Reload saved trip and request a fresh proposal; do not bypass version comparison |

## Verification record

Latest verification run on 2026-11-29 (the PostgreSQL row is from an earlier linked-project run):

| Check | Actual result |
| --- | --- |
| `npm run test:ai` | 54 passed (mocked provider/auth/database boundaries) |
| `npm run test:ai:ui` | 24 passed (12 flows each on desktop and mobile, mocked network) |
| `npm run build` | Passed; only the existing >500 kB chunk-size warning |
| `npm run lint` | Exit 0, no reported warnings |
| Deno entrypoint check | Passed |
| Real hosted feature test | Healthy provider; extraction, prompt-aligned questions, recommendations, generation, proposal-only modification, Indonesian chat, and anonymous rejection passed |
| Real browser/cloud test | Passed with a real temporary session: recommendation, generation, `source: "ai"`, Supabase save, local-cache clear, and cloud-only reload |
| PostgreSQL `ai_security.sql` | Previously passed on the linked project in a rolled-back transaction: ownership, cross-user access, preference references, per-user quota |

All three migrations and the `ai` function were deployed to the linked NusaTrip project with permission. Existing AI secrets were not replaced. The live tests used the configured `nemotron-3.5-lightning` model and deleted only their temporary account/data. An earlier full live run hit a `modifyItinerary` 504; the latest run passed. Do not treat that as a guarantee against provider latency. Frontend hosting deployment was not performed; run the local app or deploy the new frontend build separately. Whole-site performance, motion, about-page, dependency audit, and unrelated regression suites were not rerun for this change.

Interface verification covers planning and the existing assistant integration, with no visual redesign. The AI surfaces use the current warm editorial tokens and existing components. Recorded interactions: extraction error -> safe message -> retry; pending extraction -> manual field edit retained; recommendation error -> retry -> results; keyboard top selection -> selected state; generate -> saved itinerary with `source: "ai"`; clear cache and reload -> cloud activities retained; empty recommendations -> no invented results and disabled generation; assistant Cancel -> no commit; keyboard submit -> review; Apply -> conditional update; stale version -> refused update. Desktop/mobile tests assert no horizontal overflow and no uncaught page errors. Recommendation reason text measured `rgb(108, 82, 52)` at 13.5px on a white/cream card (7.25:1 on white); the primary CTA is white on `#546745` (6.10:1). This is targeted verification, not a complete screen-reader or axe audit. See `docs/AI_DELIVERY_CHECK.md` for the scoped interface gate, not a whole-site accessibility certification.
