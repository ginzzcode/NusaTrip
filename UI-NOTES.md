# UI refinement

> Historical notes for the previous charcoal/amber theme. The current Sky Blue, White and Red identity is documented in [`docs/VISUAL_IDENTITY.md`](docs/VISUAL_IDENTITY.md). Test counts below refer to earlier runs, not the current redesign.

## Direction

Travel editorial, using the existing charcoal, ivory, and amber identity. Energy 2 / Rhythm 2 / Motion 2. Existing destination photographs and content are retained; no new external assets or dependencies are required.

## Decisions

- Keep the dark background as the existing site's photo-gallery treatment, rather than introducing a separate theme redesign.
- Keep DM Serif Display for destination-led editorial headings and DM Sans for readable forms and navigation.
- Place the planning input before the destination gallery so the primary task is visible earlier.
- Use a softer sand-amber CTA with dark text for hierarchy and legibility (10.20:1 contrast).
- Retain photographic cards because choosing a destination benefits from a visual preview; stagger their baseline rather than adding floating animations to every card.
- Reserve the elevated panel treatment for the planning input, with a border change that connects keyboard focus to the form.
- Use slow, low-opacity amber background movement to give the page the atmosphere requested, without moving the text or introducing unrelated illustrations.
- Add two broad gradient wave layers at the owner's request, using copper and amber from the existing palette. Opposing 12s/16s transform cycles create visible flowing motion; low-opacity fills keep text readable. Waves are decorative, ignore pointer input, pause in hidden tabs, and become static under reduced motion.
- Add original SVG silhouettes of Monas, Tugu Pahlawan, Tugu Yogyakarta, Bajra Sandhi, and Jembatan Ampera as an Indonesian travel motif. Each sits inside its wave's animated wrapper; copper/amber fills fade at the base to merge with the wave. Responsive widths preserve landmark proportions. At the owner's request, each silhouette now has a separate CSS transform wrapper with staggered 9-14s float cycles, 8-14px lift, and 1-2 degree rocking so it moves softly relative to the wave rather than being rigidly attached. Both animation levels pause in hidden tabs and stop under reduced motion. Existing Energy 2 / Rhythm 2 / Motion 2 direction is retained.
- Use short route entrances to orient users after navigation. Search/filter parameter changes do not replay the route entrance.
- Keep carousel movement continuous on hover with subpixel transform compensation. Pause while dragging or using keyboard focus; resume immediately at the original 26 px/s speed after pointer release, without a delay or acceleration ramp.
- Replace carousel arrow buttons with left-button drag and touch swipe. Preserve ordinary card clicks, suppress accidental navigation after dragging, and offer arrow-key scrolling on the focused gallery. No pause/start controls are shown; motion follows the operating system's reduced-motion preference, ignoring the retired manual pause preference.
- Hide duplicate carousel content from assistive technology and remove duplicate keyboard stops while retaining its pointer links for a continuous visual track.
- Stop decorative background animation in hidden tabs and carousel updates outside the viewport.
- Split secondary pages with React lazy imports and keep the landing page eager; a Suspense loading status retains the header and footer while a route loads. Replace Motion's simple entrance effects with CSS transforms/opacity so the animation library is no longer included in the built application (the dependency is retained).
- Load only the two active font families. Use Unsplash width-based source sets and layout-specific sizes so smaller cards can request smaller photos; eagerly load only the first two original carousel cards, not its duplicate group.
- Suspend the carousel's requestAnimationFrame loop, not just DOM writes, when hidden or outside the viewport. Cache its loop width via ResizeObserver instead of reading scrollWidth every frame; retain fractional transform compensation, drag handling, and keyboard behavior.
- About page: retain the same editorial palette and typography, introduce the team story before individual profiles, and use an open portrait-and-biography layout rather than inventing social proof. All missing identities are explicit placeholders, with no fabricated photos or dead social links. Team content lives in `src/data/team.js`.

## Verification

`tests/ui-motion.spec.js` covers device motion preferences, reduced-motion navigation visibility, carousel dragging, duplicate keyboard stops, and prompt submission. Existing application coverage remains in `tests/app.spec.js`.

The landmark regression checks all five SVGs, their membership in the two wave wrappers, preserved aspect ratios and responsive size hierarchy, inherited pointer pass-through, shared movement, reduced-motion stability, horizontal overflow, and browser errors. All 20 desktop/mobile motion tests passed. Visual checks use 1440px desktop and 390px mobile viewports; screenshots are saved in `.playwright-mcp/landmarks-desktop.png` and `.playwright-mcp/landmarks-mobile.png`.

The existing prototype disclaimer is retained. Authentication, recommendation logic, sample destination data, and trip persistence are not replaced by this visual update.

## Independent landmark motion and optimization verification

- Production build: initial JavaScript changes from one 803.58 kB chunk (233.65 kB gzip) to three initially requested chunks totaling 527.74 kB (156.10 kB gzip), approximately 33% less gzipped initial JavaScript. The entry chunk alone is 476.83 kB; secondary route chunks are deferred. This is a bundle-size comparison, not a measured page-speed or Core Web Vitals claim.
- Production preview confirms only those three JavaScript assets load on the landing page, all five independent float transforms change over time, and a desktop postcard requests a 320 x 392px portrait crop instead of a 900px-wide landscape source. Portrait source crops preserve sharpness after object-fit fills the tall cards.
- Full desktop/mobile suite: 108 tests passed. After the final portrait-source refinement, all 32 motion, performance, and about-page tests passed again. Build succeeds; lint has only the pre-existing warnings.
- Two onboarding tests now wait for the Bali option before interacting and poll persisted preferences, rather than checking synchronously while a lazy page is still loading. No onboarding behavior was changed.
- PASS, changed-scope hard gates: production screenshots reviewed at 1440 x 900 and 390 x 844; no horizontal overflow; decoration is aria-hidden and pointer-transparent; reduced motion disables wave and landmark movement; production console has zero errors.
- PASS, purpose and liveliness: existing Energy 2 / Rhythm 2 / Motion 2 and copper/amber editorial identity remain; independent float timing serves the owner's requested softer movement, using transforms only and no per-frame React updates.
- PASS, regression interaction evidence: mobile menu opens/closes/navigates; header/footer links navigate; prompt clear empties the input; login CTA preserves prompt; demo login proceeds to planning; filters/search show matching and empty states; onboarding reaches review and recommendations; itinerary reorder/delete/edit/save work; logout locks personal pages; carousel drag/swipe/keyboard behavior and focus pause remain intact.
- PASS, performance evidence: route-on-demand/direct-refresh tests pass; responsive image and font-family checks pass; requestAnimationFrame instrumentation confirms carousel frames stop offscreen and resume on return. No new claims, content, controls, palette, or visual assets were introduced in this follow-up.
