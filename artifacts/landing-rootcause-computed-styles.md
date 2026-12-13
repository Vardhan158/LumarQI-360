# Landing page CSS root-cause verification

## Root cause

Tailwind v4 is imported in `src/index.css` through `@import "tailwindcss";`. Tailwind emits preflight and utility styles into cascade layers. The later global reset and anchor rules were unlayered author rules, so their declarations outranked layered utility declarations regardless of selector specificity or source order. Specifically, `* { margin: 0; padding: 0; }` forced utility margins and padding back to zero, and `a { color: var(--primary-color) }` overrode text color utilities on footer links. There are no conflicting global width or max-width declarations. The Vite Tailwind plugin and import are active; `mx-auto`, `px-6`, `p-6`, `gap-6`, and the exact `max-w-[1440px]` utility are generated. `max-w-7xl` is not used and therefore is not emitted.

## Browser computed styles — before (Chrome desktop, 1902 × 984)

- Landing shell: x=0, width=1887px, padding=0px.
- Hero section: x=0, width=896px, margin=0px, padding=0px; centered only within its left-anchored column.
- Journey card: x=0, width=464px, padding=0px.
- Footer: x=0, width=1440px; `pt-12`/`pb-8` computed to 0px.
- Footer link color: `rgb(36, 75, 67)` on the dark footer background (insufficient contrast).
- Document horizontal overflow: none; navbar controls were clipped at narrower widths despite the hidden overflow.

Screenshot: `landing-before-desktop.png`.

## Browser computed styles — after (Chrome desktop, 1902 × 984)

- Content container: x=223.5px, width/max-width=1440px, left/right margins=223.5px, horizontal padding=32px.
- Hero: x=495.5px, width=896px, auto margins=240px per side, centered in the available content width (center offset 0px), text-align=center.
- Journey, quality, professional cards: 24px padding on all four sides.
- Journey, quality, and professional grids: 24px column gap and row gap.
- Footer link color: Tailwind `text-slate-300` (`oklch(0.869 0.022 252.894)`); measured contrast ratio 13.64:1.
- Document horizontal overflow: none.

## Responsive browser checks

| Viewport | Container horizontal padding | Hero center offset | Header actions fit | Horizontal overflow |
| --- | ---: | ---: | --- | --- |
| Desktop 1902 × 984 | 32px | 0px | Pass | No |
| Tablet 768 × 1024 | 24px | 0px | Pass | No |
| Mobile 390 × 844 | 16px | 0px | Pass | No |

The tablet quality-card grid uses two columns; mobile uses one. Journey and professional card padding remains 24px. Header action right edges are 729px on tablet (753px layout width) and 374px on mobile (390px width).

Screenshots: `landing-after-desktop.png`, `landing-after-tablet.png`, `landing-after-mobile.png`.

## Navigation and build

- Landing “Start Your Project” CTA navigated to `/register` in the live browser.
- Landing “Sign In” CTA navigated to `/login` in the live browser.
- `npm.cmd run build` in `frontend`: PASS (Vite production build completed; existing large-chunk and ineffective-dynamic-import warnings remain).
- Public landing copy search for the specified internal terms and the related “8-Role Ecosystem”/“Cross-role collaboration” wording: no matches.

