# Presentation contract

The skill bundles its viewer, theme tokens, font, and interaction code. The scene, framing, and explanation follow the design decision rather than a fixed visual-polish template.

## Viewer styles

The theme values are in `assets/viewer/tokens.css` and documented in `references/viewer-tokens.json`. Layout and controls are in `assets/viewer/viewer.css`.

| Treatment | Bundled use |
| --- | --- |
| Editor, panel, card, text, and border colors | Semantic tokens with light and dark values |
| Typography | Local Inter variable WOFF2; body 14/20, medium step titles, heading 24/28, caption 12/16 |
| Floating toolbar | Translucent panel, full rounding, blur/saturation, inset outline, subtle shadow |
| Selected segment | Quiet track with a raised, fully rounded selection |
| Canvas surround | Neutral editor background and compact spacing |

The font and its license are bundled. The export uses native browser styles, scripts, and animation APIs.

The chrome defaults to the system color preference. `chrome.theme` can pin light or dark. Scene backgrounds belong to the design canvas; they do not recolor the surrounding editor surface. Preview documents retain their own typography, colors, layout, and theme.

Selected narrative cards use `darken-50`, with no border or shadow. Every toolbar control, including the comparison track and its selected segment, is fully rounded.

Each affordance is label-only or icon-only. Before/After and the optional back link use labels; the other review controls use icons with accessible names and tooltips. The narrative ends after the last decision, without a related-content footer.

Focus marks use `selection-500`: blue in both themes. Their fill and edge derive from that token. The canvas wrapper has no decorative border, shadow, or corner mask. The preview owns its actual corners; the camera clips rectangular detail views. The editor surface owns its own rounding and clipping.

## Interaction contract

1. Scrolling selects decisions during the next animation frame, using a consistent reading zone and a small boundary margin. Direct navigation centers short decisions in that zone; long copy starts below the preview. Leading and trailing space keep Overview and the final decision reachable. Previous/Next and J/K provide precise selection.
2. Navigation moves directly from the visible design to the selected target. Successive refinements keep their cumulative changes. A new decision cancels stale Replay work.
3. Before/After immediately shows and holds a complete endpoint within the active decision. Leaving ends inspection; revisit selects After. Replay alone shows Before, then animates to After. `from` supplies a cumulative step's Before endpoint.
4. Focus starts visible on step entry, can be hidden with the toolbar or H, and stays hidden through same-step comparisons. Large regions default to outlines.
5. Each scene owns its preview and endpoints. The preview aperture stays stable while a camera move pans or zooms to the authored view. A comparison shares its camera; Full view restores context, and Expand gives it the viewport.
6. The preview is fixed so review-control focus cannot select another decision through browser scrolling. Camera clips are non-scrolling; focusing an HTML control cannot shift the crop.
7. HTML scenes keep their document and stay opaque between versions. The preview owns its property transitions and local entrances; the viewer tracks geometry without scaling text or adding another fade. A different scene crossfades once its preview is ready. Captures use a simple crossfade because their elements cannot move independently. The reader's input is separate from presentation presets.
8. Wheel, pointer, and keyboard story navigation use the same design motion. Endpoint inspection resolves immediately. The system reduced-motion preference is passed separately and disables motion, including Replay.
9. Current preview errors belong to the active step, state, and side. They clear on recovery; diagnostic history retains the failure for verification. Focus coverage reports clipped targets without changing the authored frame.

## Full design pages

An HTML scene can open at full size in a separate browser tab. The generated link selects the current state. Its standalone page contains the actual preview document and a small state initializer, without walkthrough chrome, annotations, or the embedded-preview bridge.

Generated design pages live in `<output-name>.designs/`. The walkthrough remains self-contained for its own presentation; preserve that folder to keep its full-design links. The lock records their hashes. `preview.openHref` can instead point to an existing full design; `false` disables the link and generated page.

Use the coding agent's available browser inspection, annotation, or commenting capabilities when the person wants to iterate. The presentation does not install or prescribe another inspection, tuning, or commenting library. Comments should refer to the relevant decision and design state; changes belong in the source or preview before rebuilding.

## Verification

Separate mechanical checks from communication review. A correctly fitted canvas does not establish that the subject is clear or its labels readable. Inspect a relevant desktop view, the hardest narrow view, and the unmarked design. Follow verification.md for a bounded smoke pass or a maintainer regression pass.

The model/build tests cover state restoration, scenes, camera fitting, readability, source preservation, and export packaging. Browser scenarios exercise live selection, forward/reverse transitions, Replay cancellation, review controls, and camera behavior.
