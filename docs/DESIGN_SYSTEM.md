# AXIOM Website Design System

**Phase:** 2 — responsive website foundation and visual refinement. **Status:** premium light-silver presentation implemented in source; current browser evidence and remaining acceptance boundaries are tracked in `FINAL_JUDGE_READINESS_REPORT.md`. This describes the browser-based website only. It is an original AXIOM visual system preserving the six Steel Grey colors, with user-approved white as a neutral canvas; no external fonts, image embeds, analytics, or icon package are used.

## Design principles

- Make financial infrastructure feel calm, precise, and reviewable.
- Use a bright white/silver canvas with dark graphite typography, translucent cool-grey navigation and hero glass, layered neutral lighting, fine illuminated edges, and restrained silver reflections.
- Keep the interface legible before decorative: no heavy blur behind dense copy, no color-only status meaning, and no motion required to understand content.
- Reserve stronger glass for floating navigation, controls, hero optics, and contextual capsules; keep reading panels clearer and less transparent.
- Never style a demo state in a way that implies real financial activity or successful blockchain verification.
- Responsive browser design for desktop, tablet, and mobile screen sizes. No mobile-app deliverable is part of AXIOM.

## Color tokens

| Token / semantic role | Exact color | Use in the light presentation |
|---|---|---|
| `--axiom-bg` | `#0F1115` | Brand deep-background token; graphite ink and structural contrast on the light canvas |
| `--axiom-graphite` | `#2A2F36` | Strong secondary text, structure, and dark controls |
| `--axiom-steel` | `#4B5563` | Readable secondary copy, dividers, and restrained steel detail |
| `--axiom-silver-mist` | `#9CA3AF` | Decorative silver details only on light surfaces; not small text on white |
| `--axiom-border` | `#D1D5DB` | Silver borders, highlights, and frosted-surface transitions |
| `--axiom-light` | `#F3F4F6` | Frosted surfaces, soft fills, and light text on dark controls |
| `--axiom-canvas` | `#FFFFFF` | User-approved neutral page canvas; not a replacement or seventh Steel Grey brand color |

Derived surfaces/lines use alpha blends of the Steel Grey colors, white, and `transparent`; no unrelated hue is introduced. State examples use labels/icons and neutral contrast rather than green/red signaling.

## Typography

- System stack: `Inter`, system UI, Apple system, Segoe UI, sans-serif. No remote font request.
- Display: 48–83px fluid on landing, tight tracking, weight 520–560.
- Page heading: 28–32px; section heading: 29–45px fluid; card heading: 16–19px.
- Body: 14–16px with 1.6–1.8 line height. Secondary copy retains a readable 14px baseline on narrow viewports except compact metadata.
- Eyebrows and metadata: generally 9–11px, uppercase, letter-spaced. Essential preview disclaimers remain at least 11px. Do not use compact metadata for essential instructions or status explanations.

## Spacing, layout, and breakpoints

Spacing tokens use a 4px base: `--space-1` 4px, `--space-2` 8px, `--space-3` 12px, `--space-4` 16px, `--space-6` 24px, `--space-8` 32px, `--space-12` 48px, and `--space-16` 64px. Page content is capped at 1200px with fluid gutters; dashboard content is capped at 1320px. Cards use 10–24px padding, depending on density.

| Browser width | Layout behavior |
|---|---|
| Above 1020px | Full desktop navigation; two-column hero; dashboard side rail; multi-column cards |
| 761–1020px | Compressed tablet/compact desktop gutters; hero visual scales; dashboard rail remains visible; panels stack where needed |
| 481–760px | Mobile browser navigation disclosure; single-column landing; horizontal dashboard navigation; stacked panels |
| 320–480px | Compact mobile browser gutters and typography; dashboard metrics stack; all content remains scrollable without horizontal page overflow |

CSS media queries: `max-width: 1020px`, `max-width: 760px`, `max-width: 480px`.

## Glass surfaces and depth

- Body lighting uses a white neutral canvas with static silver radial layers and Steel Grey tonal transitions. Lighting is static; there are no continuously animated background effects.
- Shared `GlassPanel` content surfaces use light, mostly solid silver gradients, fine borders, top-edge reflections, and soft depth. They do not rely on blur behind dense content.
- Floating site navigation, controls, workspace chrome, preview shell, closing panel, orbit core, and orbit capsules use stronger frosted layers, white/silver reflections, controlled backdrop blur where supported, and distinct depth. This separates floating functional chrome from quieter content.
- The landing provenance illustration layers neutral orbital outlines, a translucent dimensional core with nested reflective rims, and floating glass context panels. Orbits are non-semantic decoration; visible labels describe an illustration, not live data.
- Small text uses dark graphite/steel foregrounds on light surfaces; `#9CA3AF` is decorative only. Blur is concentrated on bounded surfaces, not the full page. If `backdrop-filter` is unavailable, a `@supports` fallback uses opaque light silver fills while retaining borders and highlights.
- The six official brand colors remain intact. White is the explicitly user-approved neutral canvas. No unrelated accent hue, external asset, package, remote font, or colorful glow is introduced.

### Web adaptation principles

Apple describes Liquid Glass as a dynamic platform material with lensing, adaptive light, translucency, and responsive movement. The browser implementation is an original CSS approximation of those visual principles; CSS does not invoke or reproduce Apple's native Liquid Glass implementation and does not physically refract/distort page pixels. Layered gradients, translucent borders, pseudo-element highlights, blur, and perspective create a controlled lensing illusion.

- Stronger glass is reserved for floating navigation, interactive controls, and the signature orbit/capsules. Information panels use quieter, clearer silver surfaces to preserve hierarchy and readable content, following Apple's guidance to use material effects selectively.
- The orbit uses a core plus three elliptical 3D rings with independent 62s, 79s, and 101s transform cycles; the middle ring reverses direction. A moving silver sheen and two slower independent capsule floats add motion without JavaScript animation loops.
- `IntersectionObserver` resumes the orbit while it approaches/is in view and pauses its CSS animations when it leaves. Page visibility also pauses the orbit in hidden tabs. Without IntersectionObserver, the CSS animation remains available and scroll reveals degrade to fully visible content.
- Scroll reveals use one `IntersectionObserver` for marked sections, animate opacity/translate only once, and leave all text visible when reduced motion is requested or JavaScript observation is unavailable. A top sentinel toggles the sticky navigation's stronger scrolled material without a per-scroll JavaScript handler.
- Motion uses CSS transforms and opacity, no scroll hijacking, no animated background, no remote asset, and no continuous requestAnimationFrame loop. The reduced-motion media query disables orbital/capsule movement and reveals all page content immediately.

Research references, reviewed 2026-12-18: [Apple Liquid Glass overview](https://developer.apple.com/documentation/technologyoverviews/liquid-glass), [Apple HIG Materials](https://developer.apple.com/design/human-interface-guidelines/materials), [WWDC25 Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/), [MDN CSS animations](https://developer.mozilla.org/en-US/docs/Web/CSS/animation), [MDN Intersection Observer](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API), and [MDN reduced-motion guidance](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Using_for_accessibility).

## Components

- **Brand:** original geometric AXIOM mark as inline SVG; no external asset dependency.
- **SiteHeader:** desktop links plus native `<details>` responsive disclosure navigation; links have visible focus and target normal website routes/sections.
- **ButtonLink:** primary, quiet, and outline link styles. Disabled preview button is a real disabled button.
- **GlassPanel:** shared neutral glass container.
- **SectionHeading:** consistent eyebrow, heading, and description hierarchy.
- **Workspace navigation:** semantic `<nav>`, active page via `aria-current`, horizontal overflow containment on narrow screens.
- **Unavailable modules:** preview navigation entries are non-interactive and labelled “Preview”; they do not route to or simulate an unimplemented feature.
- **Metric/ledger/policy panels:** visible labels and honest empty states; no populated financial or verification claims.
- **Form controls:** labelled native input/select/checkbox, visible focus style, readable placeholder/help text. Design-system sample controls have no enclosing form and do not submit or persist.
- **System states:** loading, empty, error, and success visual examples on `/design-system` explicitly say they are illustrative; no example claims a real operation occurred.

## Motion and interaction

- Hover lift and color transitions use 180–220ms with a restrained ease-out curve.
- One neutral loading shimmer is shown only in a labelled design-system state example.
- `prefers-reduced-motion: reduce` disables smooth scrolling and reduces animations/transitions to near-zero duration.
- No auto-playing video, scroll hijacking, or motion-only information. No parallax was needed for the chosen depth system.
- Buttons have restrained hover, focus, and pressed treatments; feature cards lift slightly on hover. The signature orbit is the deliberate exception to otherwise static content decoration and pauses when offscreen or when reduced motion is preferred.

## Accessibility foundations

- `lang="en"`, skip links, header/main/footer landmarks, hierarchical headings, labelled navigation, semantic links/buttons, labelled form controls, and focus-visible outlines are included.
- Native disclosure (`details/summary`) provides keyboard-usable compact navigation without custom JavaScript.
- Statuses are text-labelled and not indicated by color alone. Preview notices explain that no backend or blockchain connection exists.
- Viewport layouts reflow to 320px width; controls preserve touch-friendly minimum heights and page content is not intentionally fixed-height.
- Reduced-motion behavior is implemented. Contrast and keyboard/screen-size checks are reported separately in the verification record; this document alone does not claim WCAG conformance.
- The visual refinement preserves text labels and semantic controls. Rendered contrast, keyboard traversal, overflow, and reduced-motion behavior still require manual browser review as recorded in `FINAL_JUDGE_READINESS_REPORT.md`.

## Development preview boundary

The landing preview contains illustrative dashboard status placeholders; the dashboard itself is an empty state. Every preview states that it is not connected, contains no real decision/payment data, and performs no blockchain verification. UI-only states must never be used as evidence of a backend capability.

## Visual refinement — 2026-12-18

- Reworked the page lighting and navigation capsule to make the palette's depth and translucency visible immediately.
- Increased glass edge definition, inner reflections, bounded blur, and shadow separation across the landing preview, feature surfaces, workspace navigation, metrics, and design-system panels.
- Refined the decision-provenance centerpiece with nested rims and dimensional shading; added a closing glass panel with a clearly labeled design-preview call to action.
- Strengthened mobile overrides for the illustration and closing panel. These are implemented CSS decisions; desktop/tablet/mobile appearance has not yet been visually verified in a browser.

## Signature orbit and scroll motion — 2026-12-18

- Replaced the static hero circle with `SignatureOrbit`: a layered glass core with inner edge rings, moving specular highlight, three elliptical orbit tracks with different speeds/directions, luminous moving markers, and independently floating policy/audit capsules.
- `MotionController` uses IntersectionObserver to start section reveals once, pause/resume the orbit near the viewport, and alter navigation material after the top sentinel scrolls away. It uses no scroll event animation loop or dependency.
- Reduced-motion users receive a static orbit and all page content immediately visible. The component works without observer support by keeping content visible and using CSS animation as a fallback.
- Actual render, orbit continuity, browser performance, and responsive clipping still require browser verification; source inspection alone does not prove animation timing or appearance.

## Frontend dependency review

Registry and official documentation were checked on 2026-12-18 before installation. The installed runtime is Node.js 26.13.1 / npm 11.20.0. Next.js 16.5.3 requires Node.js `>=20.9.0` and accepts React `^19`; the installed React/React DOM 19.3.1 pair satisfies that peer range. ESLint 10.17.0 supports Node `^20.19 || ^22.13 || >=24`; it is paired directly with `@next/eslint-plugin-next` 16.5.3 and `typescript-eslint` 8.76.0 (both declare ESLint 10 support). The package engine minimum is set to Node `>=24.0.0` to satisfy ESLint as well as Next.js. `@types/react` 19.3.4, `@types/react-dom` 19.3.0, and `@types/node` 26.6.12 are pinned.

TypeScript 7.0.2 was the current registry latest, but the selected Next ESLint config declares TypeScript `<6.1.0`; therefore the project uses TypeScript 5.9.3, which meets Next.js's documented 5.1 minimum and the ESLint config peer range. Versions are exact-pinned in `package.json` and `package-lock.json`.

The dependencies are Next.js (browser routing/rendering and same-origin web foundation), React/React DOM (UI runtime), TypeScript and type definitions (static type-checking), and ESLint with the Next.js and TypeScript plugins (lint rules). The first ESLint config selection produced a peer override: `eslint-plugin-import@2.32.0` caps its supported peer at ESLint 9, and ESLint 9.39.5 is EOL as of 2026-08-06. The setup was changed to current ESLint 10 with Next's direct flat-config plugin and the TypeScript ESLint config, then the tree was reinstalled and checked. No Tailwind, icon library, CSS preprocessor, remote font, analytics, or paid service was added. Sources: [Next.js installation/runtime requirements](https://nextjs.org/docs/app/getting-started/installation), [Next.js support policy](https://nextjs.org/support-policy), [ESLint version support](https://eslint.org/version-support/), [React package](https://www.npmjs.com/package/react), [TypeScript downloads](https://www.typescriptlang.org/download/).

## Premium light-silver revision — 2026-12-18

- The user approved a premium light-silver presentation after reviewing screenshots. Four supplied reference images were reviewed for neutral silver atmosphere, orbital glass optics, and the separation of frosted functional chrome from clearer content. They are references only; their text, marks, and color casts are not used as AXIOM assets or styling.
- The page canvas is `#FFFFFF`; the six Steel Grey colors remain unchanged. Semantic light-surface roles use `#0F1115` and `#2A2F36` for ink/structure, `#4B5563` for readable secondary text, `#9CA3AF` only for decorative pale silver, `#D1D5DB` for edges/highlights, and `#F3F4F6` for frosted fills. White is a neutral canvas exception, not a new brand palette.
- The site navigation, workspace chrome, controls, orbit, and contextual capsules receive the strongest frosted glass, reflections, edge light, and depth. Standard feature, trust, and dashboard reading panels stay clearer and less transparent. The scrolled navigation state now retains the light treatment despite its more-specific historical dark selector.
- Light-surface fallbacks remove backdrop filtering and use high-opacity neutral fills. Desktop/tablet/mobile styles, keyboard/focus, motion, clipping, and rendered contrast remain unverified until the user reviews the actual website in Chrome. The user-provided references are not browser evidence.
- D-033 records the approved visual-direction change. D-012, D-032, approved architecture, trust requirements, and all non-visual scope boundaries remain unchanged. No backend, provider, payment, blockchain, or deployment work was started.
