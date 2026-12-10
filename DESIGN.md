# Landing page design reference

Reference: [MindMarket homepage](https://mindmarket.com/), inspected on 10 December 2026 at a 1440 × 900 desktop capture and in a live browser. This document describes the public Eco Score landing page implemented in `frontend/src/HomeLanding.jsx` and `frontend/src/home.css`.

## Visual system

| Role | Value | Evidence |
| --- | --- | --- |
| Hero green | `#8ED462` | Firecrawl branding extraction and live page |
| Warm cream | `#F5F1E4` | Firecrawl branding extraction and live page |
| Dark text | `#2C2E2A` | Visual estimate from live page |
| Main font | Inter, sans-serif | Firecrawl branding extraction |
| Accent colors | coral, yellow, blue | Observed in the reference illustration; local values are adaptations |

The reference opens on a full-height green field with a floating white navigation bar, a very large centered headline, a short subheading, and illustration at the lower edge. A cream section with large rounded top corners overlays the green area as the user scrolls. Later sections use roomy editorial type, large visual panels, a green callout, and oversized figures. The local page follows this sequence with original campus artwork and Eco Score content.

## Motion and interaction

- Headline and artwork enter with a short upward fade.
- The campus illustration has a slow floating motion.
- Story sections reveal once on scroll through `IntersectionObserver`.
- Buttons lift slightly and rotate their arrow on hover.
- The fixed navigation remains visible as the page scrolls.
- All motion stops under `prefers-reduced-motion: reduce`.

The reference loads Rive and a homepage timeline script. Its exact character rig and timeline are proprietary assets and were not reused. The local animation recreates the observed pacing and section behavior with CSS and native browser APIs.

## Local components

- `HomeLanding.jsx`: page content, original SVG campus art, four capability stories, score preview, and scroll observation.
- `home.css`: landing-only layout, color, type, responsive rules, and motion.
- `SiteApp.jsx`: shared navigation and existing assessment route entry.

The illustrative score, indicator bars, and trend in the landing page are labelled samples. Actual scoring remains in the assessment and results flow.
