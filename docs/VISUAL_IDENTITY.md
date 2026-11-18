# NusaTrip visual identity

## Direction

Charcoal holds the page. Ivory carries the words. Amber marks the next important action.

ENERGY 2 / RHYTHM 2 / MOTION 2. The photo-led, editorial layout remains, with restrained hover/press feedback and short panel transitions. Background landmarks remain a faint Indonesian travel motif, moving slowly behind content; reduced-motion settings stop them and the carousel.

## Token contract

The source of truth is `src/index.css`. Tailwind in `tailwind.config.js` references these RGB-channel variables and supports opacity modifiers.

Token names are role-based, not literal color names. `canvas`/`paper` are the darkest surfaces and `navy` is the lightest text; this keeps every existing component class working without touching layout code.

| Token | Value | Role | Use |
| --- | --- | --- | --- |
| `canvas` | `#12110E` | Page | Page background, overlay scrim |
| `paper` | `#191512` | Card | Cards, panels, prompt surface |
| `subtle` | `#211C17` | Recessed | Quiet notices, footer, form fields |
| `ice` | `#262019` | Raised | Secondary sections and selected surfaces |
| `line` | `#3A3128` | Separator | Hairlines and borders |
| `navy` | `#FDFBF7` | Primary text | Headings and important content |
| `body` | `#C6BDB1` | Secondary text | Paragraphs and supporting copy |
| `muted` | `#9A8F82` | Tertiary text | Metadata and hints |
| `ocean` | `#E9BC7F` | Amber accent | Links, icons, emphasis, route lines |
| `action` | `#EDBD7B` | Amber CTA | Main screen CTA, selected map marker |
| `action-hover` | `#F0C68F` | Amber CTA hover | Main CTA hover |
| `sky` | `#B07C3E` | Copper | Underlines, progress, decorative landmarks |
| `danger`, `danger-soft` | `#F2A6A0`, `#3A201E` | Error | Labeled errors and destructive confirmation |
| `success`, `success-soft` | `#9AD0B0`, `#1E2C24` | Success | Labeled authentication success |

Amber `action` carries **charcoal** text (`#191512` on `#EDBD7B` = 10.0:1), not white. White on amber would be 1.7:1 and is never used. Body and muted text are only used on charcoal surfaces, where they reach 5.1:1 or better. Status messages retain icons/text instead of relying on color alone.

Legacy Tailwind aliases (`ivory`, `charcoal`, `sand`, `shell`, `ink`, `graphite`, `deep`, `clay`, `gold`) reference the same semantic tokens, so no component introduces a second palette. `amber-glow-container` / `amber-radial-*` remain the real warm atmosphere layers they were originally.

## Components and hierarchy

- `Button`: `accent` and `amber` are the same amber main action — amber fill, charcoal label. `primary` is a quieter amber-tinted surface, `outline` is an amber-outline, `ghost` is a quiet text action, and `light` inverts to an ivory fill on dark.
- Header: translucent charcoal surface over the ambient background, copper brand underline, amber-tinted active nav state. Global planning links are outlined so they do not compete with a page's main CTA. The compact menu remains below 1024px; desktop links and planning text stay on one line.
- Forms: shared `.field`, recessed charcoal surface, ivory text, amber focus border and amber focus ring.
- Cards: charcoal surface, hairline border, existing tiered corner radii, deep black shadow. Photography keeps its original colors and provides the warmth and contrast.
- Main CTAs: landing prompt, authentication submit, onboarding next/review, builder next, recommendation creation, itinerary save, and saved-trip creation. The empty saved-trip view makes its header action secondary to avoid duplicate amber CTAs.
- Map: existing illustrative coordinates and schematic disclaimer retained. Amber connecting line and numbered markers, one selected amber marker, selected text/pressed state, keyboard selection and bounded schematic zoom. This is not a road map or live navigation integration.
- Notices, errors, skeletons, toasts, assistant proposals and empty states use the same charcoal surfaces and readable ivory text tokens. Skeletons shimmer with ivory at low opacity rather than white.

## Reasons for retained design choices

- DM Serif Display preserves the travel-editorial voice rather than making the application resemble a dashboard; DM Sans remains the readable form/navigation face.
- Existing layouts preserve established task order and reduce functional risk; typography and whitespace carry hierarchy before color.
- Amber is reserved for intent, so repeated card actions stay quiet while the primary task reads first. A single amber CTA per screen keeps that hierarchy legible.
- The darker canvas lets destination photography act as the page's light source, matching the original photo-gallery treatment.
- Deep shadows distinguish raised cards/panels from the charcoal canvas without adding a lighter border palette.
- Existing arrows indicate progression, reorder or route movement; existing icons label travel attributes, validation and assistant actions, not invented features.
- Photography, landmark shapes, content and team placeholders are retained; no new generated assets, statistics or testimonials were introduced.

## Verification

`tests/identity.spec.js` adds token contrast assertions, single-amber-CTA checks, layout overflow checks, route screenshots, focus/validation, mobile-menu Escape, reduced motion, onboarding review, recommendations, itinerary saving, marker selection, zoom, saved trips and tablet builder checks.

Screenshots are written to `docs/screenshots/identity-*.png`. Existing behavioral suites remain the regression baseline. Browser demo sessions and mocked AI UI tests do not verify hosted Supabase or a real AI provider.

### Executive review gates

| Gate | Result |
| --- | --- |
| Purpose | Amber marks the next action; charcoal carries the editorial content. Hierarchy is readable at a glance on the landing prompt, onboarding review and builder. |
| Visual craft | Warm mono-accent palette; one accent tone for CTA, accent, and copper decoration. Type scale and spacing unchanged from the accepted layout. |
| Liveliness | Amber radials drift on 64–88s cycles, background waves on 64–92s, landmark floats on 9–14s. Everything pauses when hidden and stops under reduced motion. |
| Copy | No user-facing text changed during the theme revert. |
| Accessibility | Token pairs tested at WCAG AA 4.5:1 for text and 3:1 for focus and non-text UI. Amber never carries white text. |
| Functional integrity | Routing, authentication, Supabase access, trip persistence and the AI assistant are untouched; their suites are re-run. |

### Visual review

- Reviewed landing, explore, login, about and not-found at 1440px, plus landing and explore at 390px, and the authenticated builder and saved-trips pages.
- No page-level horizontal overflow at the tested phone, tablet and desktop widths. The destination carousel intentionally clips inside its horizontal viewport.
- Dialog scrims now use the charcoal canvas with a slight blur so a dark card no longer disappears into an ivory-tinted scrim.
- Token text/background pairs are tested against WCAG AA 4.5:1. This is targeted accessibility verification, not a complete screen-reader or axe audit.

### Evidence

| View | Screenshot |
| --- | --- |
| Landing, desktop | [`identity-landing-desktop.png`](screenshots/identity-landing-desktop.png) |
| Landing, mobile | [`identity-landing-mobile.png`](screenshots/identity-landing-mobile.png) |
| Explore, desktop | [`identity-explore-desktop.png`](screenshots/identity-explore-desktop.png) |
| Preference review, mobile | [`identity-review-mobile.png`](screenshots/identity-review-mobile.png) |
| Itinerary, desktop | [`identity-itinerary-desktop.png`](screenshots/identity-itinerary-desktop.png) |
| Selected schematic marker, mobile | [`identity-map-mobile.png`](screenshots/identity-map-mobile.png) |
| Builder, 768px header | [`identity-builder-768-desktop.png`](screenshots/identity-builder-768-desktop.png) |

### Remaining limitations

- Existing footer copy describes all recommendations and modification suggestions as local. Recommendations remain locally ranked, but the integrated assistant can request external AI proposals; that existing copy is not fully aligned with the provider-backed path and was retained during visual-only work.
- Team profiles remain honest placeholders. Travel prices, timing and coordinates remain prototype data. The map has no live tiles or verified road routing.
- Hosted Supabase authentication/persistence, actual database RLS/quota execution and real-provider requests were not verified here. They require deployment credentials, server secrets and a real authenticated session; demo/mocked tests are not substitutes.
- Legacy class/variant names remain compatibility hooks, not a second visual theme. Existing lint warnings were not refactored as part of this theme change.
