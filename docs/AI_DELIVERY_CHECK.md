# NusaTrip AI delivery check

Scoped gate for the AI planning and assistant surfaces. This is not a whole-site accessibility, performance, or security certification.

## Scope

Checked:

- `/rencana` and `/onboarding`: prompt-gated preference extraction, loading, retry, and field edits made while a request is pending.
- `/rekomendasi`: real recommendation request, selection, itinerary generation, save, and cloud-only reload.
- `/itinerary/:id`: AI activity rendering and the assistant's proposal-only modification flow.
- Desktop (1440 x 900) and mobile (390 x 844) layouts for those flows.

Not checked here: landing, explore, about, admin, payments, live pricing, live road routing, or hosted frontend deployment.

## Design read

The AI surfaces use the app's existing warm editorial theme in `src/index.css`: Old Lace canvas, white/cream cards, cafe-noir headings, coffee body text, ebony actions, and Outfit. The work added functional states, not a new palette, font, icon set, or generated asset. Existing cards, buttons, badges, notices, skeletons, and focus styles were reused. The assistant remains a side panel and proposals remain review-first.

## Gate summary

| Gate | Result | Evidence |
| --- | --- | --- |
| Real provider path | PASS | Live run on 2026-11-29: health, extraction, prompt-aligned questions, recommendations, generation, modification proposal, Indonesian chat, and anonymous 401 all passed. |
| Real browser and cloud path | PASS | Real session produced `source: "ai"`, saved the trip, cleared the local cache, and retained AI activities after reload. |
| Loading, error, retry, cancellation | PASS | 24 mocked UI tests (12 flows on desktop and mobile) cover pending states, safe errors, retry, cancel, and keyboard submission. |
| Proposal-only modification | PASS | Review appears before any write. Cancel leaves the trip unchanged. Apply uses an `updated_at` comparison; a stale version is refused. |
| Empty and invalid output | PASS | Empty recommendations show no invented cards and disable generation. Invalid or failed AI responses show safe messages, not fake success. |
| Responsive layout | PASS | Tested at 390 x 844 and 1440 x 900. No horizontal overflow in the planning, recommendation, and itinerary flows. |
| Contrast, scoped | PASS | Recommendation reason text measured at `rgb(108, 82, 52)`, Outfit 13.5px, on a white-to-`#FDFCF7` card: 7.25:1 on white. Primary CTA is `#FFFFFF` on `#546745`: 6.10:1. |
| Build, lint, type check | PASS | `npm run build` passed; `npm run lint` exited 0; Deno check passed. |
| Frontend hosting | NOT DEPLOYED | The Supabase function is live. The frontend still runs locally or needs a separate deployment. |
| Provider stability | CAVEAT | Latency can produce a 504. An earlier modification run timed out; the latest full run passed. Retry states are present, but uptime is not guaranteed. |

## Control-level evidence

- Empty prompt: submit is blocked with `Isi prompt rencana perjalananmu terlebih dahulu`.
- Valid prompt: loading copy, spinner, and progress bar appear before the generated questions.
- Extraction failure: a 504 shows `Layanan AI melewati batas waktu.`; the raw provider message is absent; `Baca ulang dengan AI` retries successfully.
- Pending extraction edit: a city selected while the request is in flight remains selected after the response.
- Recommendation failure: a 503 shows `Coba rekomendasi lagi`; retry returns results.
- Keyboard selection: focusing `Pilih 3 Teratas` and pressing Enter changes the cards to `Dipilih`.
- Generation: `Susun Itinerary` navigates to `/itinerary/:id`; the saved record has `planning_metadata.source === "ai"`.
- Cloud-only reload: removing `nusatrip-ai:trips` and reloading still shows the AI activity from Supabase.
- Empty recommendations: no cards are invented and generation stays disabled.
- Assistant review: loading, proposal review, Cancel without commit, keyboard submit, Apply, and stale-version refusal all behave as described.
- Mobile: 390px layout has no horizontal document overflow; recommendation cards and actions remain reachable.

## Contrast values

| Pair | Ratio | Use |
| --- | --- | --- |
| `#6C5234` coffee on `#FFFFFF` | 7.25:1 | Body and recommendation reasons |
| `#6C5234` coffee on `#F7F6E3` Old Lace | 6.65:1 | Supporting text on the page canvas |
| `#FFFFFF` on `#546745` ebony | 6.10:1 | Primary action label |
| `#4E351E` cafe noir on `#FFFFFF` | 11.33:1 | Headings |

The recommendation reason is 13.5px, so the 4.5:1 normal-text threshold applies; it passes. Disabled text, every hover/focus state, and decorative hairlines were not exhaustively measured. No axe or screen-reader audit was run.

## Commands and results

Run on 2026-11-29:

```powershell
npm run test:ai
# 54 passed, 0 failed

npm run test:ai:ui
# 24 passed in 1.3m: 12 flows x desktop/mobile

npm run build
# passed; only the existing >500 kB chunk-size warning

npm run lint
# exit 0, no reported warnings

npm exec --yes --package deno -- deno check --config supabase/functions/deno.json supabase/functions/ai/index.ts
# passed

$env:RUN_AI_LIVE = 'true'
node --env-file=.env scripts/test-ai-live.mjs
# health, extraction, questions, recommendations, generation,
# modification proposal, chat, anonymous rejection passed
# temporary account and owned data cleaned up

$env:RUN_AI_LIVE = 'true'
$env:RUN_AI_BROWSER = 'true'
$env:AI_BROWSER_ONLY = 'true'
node --env-file=.env scripts/test-ai-live.mjs
# real browser recommendation, generation, cloud save, and
# cloud-only reload passed; source === "ai"; temporary account cleaned up
```

## Caveats

- The mocked UI suite intercepts `/functions/v1/ai` and `/rest/v1/trips`. It proves UI behavior, not provider availability or RLS.
- The live runs create a temporary non-admin account and delete it in `finally`. They incur provider cost. No key, token, or provider body is printed.
- Prices, travel times, and routes remain illustrative local estimates. The model does not receive prices, coordinates, or opening hours.
- Demo and test sessions intentionally use the local recommendation/generation fallback. The real-session browser assertion `source === "ai"` is what proves the provider path; do not treat demo output as provider success.
- Provider latency can still produce a 504 after the UI timeout. The retry path is tested; guaranteed availability is not claimed.
- `docs/VISUAL_IDENTITY.md` describes an earlier dark theme. The rendered UI and `src/index.css` are the current source of truth for this check.
- Frontend hosting was not deployed. This gate covers the local app plus the live Supabase function.

## Verdict

PASS for the scoped AI planning and assistant delivery, with the provider-stability, demo-fallback, and hosting caveats above.
