# Verify enough to support the explanation

Show the first coherent draft before a broad capture or test pass. Verify according to what changed and what could invalidate the artifact.

## Ordinary walkthrough: smoke pass

1. Run `build.py --check`. Review copy, framing, and provenance warnings. They are editing prompts rather than proof of quality.
2. Open the exported bytes. Inspect one representative desktop scene and the hardest mobile frame. With several scenes, inspect each distinct subject once.
3. Check that entering a comparison reveals the change. Hold Before and After, hide focus, move to another step, and confirm focus resets. Check one backward jump and a scene switch.
4. Exercise the interaction being claimed. A capture supports a visible state; source inspection alone does not establish a working flow.
5. Inspect the design with focus hidden. Can a reader identify the subject, read the important labels, and understand the difference at this size?

Do not run every step at every breakpoint by default. Add coverage for unusual geometry, interaction, or a demonstrated failure. Recheck changed copy locally instead of rerunning all unrelated steps.

## Viewer changes: regression pass

Run the model and build tests. Then exercise cumulative states, repeated endpoint comparisons, automatic reveal cancellation, manual controls, focus reset, scene isolation, view reset, portrait framing, and rapid navigation. Check both desktop and mobile. Preserve a failed original path when adding a different one.

```sh
node --test <skill-dir>/tests/model.test.cjs
python3 -m unittest discover -s <skill-dir>/tests -p 'test_*.py'
```

Use the browser already available to the coding agent. Verify that the requested viewport actually applies to the tested tab. `tests/browser-scenarios.json` lists reusable interaction sequences; `tests/browser-probe.mjs` reads the viewer's state without changing it. Adapt these to the available browser rather than installing another browser stack.

For HTML scenes, check Open design once: it must open a full page at the selected state, with working source controls and no walkthrough overlays. Use native browser inspection, annotations, or comments when those capabilities are available and requested. Do not inject a separate library for routine review.

## Keep test claims accurate

Wait on the viewer's state and readiness hooks, including `data-transitioning`, `data-navigating`, and `data-preview-settled`. An autoplay's Before state can be settled while its reveal is still pending. Use readiness rather than long fixed sleeps.

Readability means the selected title and useful copy are in the viewport below the pinned preview. Being below the preview is insufficient if the whole step is off screen. It also does not establish that the preview itself is legible.

If a direct side click fails, selecting the step first and passing is a different result. Retain the original failure until it is fixed or explicitly excluded. Report counts with failed/skipped checks and their scope. A passing replacement path cannot retroactively validate an earlier export.

Image-only exports omit the HTML bridge and messaging code. HTML previews require their bridge; do not disable it through search-and-replace. Review any restrictions imposed by the destination where the person will open the artifact.

## Native capture path

Reuse matching simulator captures or an existing capture test when available. If new iOS captures are required, create output/log folders before launching the build. Fix appearance, text size, simulator, data, and status bar for both revisions. Use isolated revisions so the person's checkout stays intact.

Use `simctl` for appearance/status bar and screenshot export. Use an existing accessibility snapshot or XCUITest frames when precise target rectangles are needed. Record whether those coordinates are points or pixels and the capture scale. Do not create a new app test suite solely to annotate a small, already captured change.

Inspect focused crops as well as the complete screen. Include a mobile detail view for portrait captures. A still image cannot establish moving indicators, Play/Pause, or live hardware behavior. Keep those limits in shared provenance or next to the affected claim.
