# Verify the claim and the presentation

Show a coherent draft before a broad capture pass. Separate static validity, runtime health, and communication quality; success in one does not establish the others.

## Static check

Run `build.py --check`. It checks the manifest and local resources without encoding media or opening a browser. Review its copy and framing warnings. The report marks rendered checks as not run.

## Fast browser pass

Use the agent's browser, or browser automation already available in the project. Reusing it requires no new library. If neither is available, deliver the draft with visual verification marked incomplete.

Open the exported bytes in a fresh page. `tests/browser-probe.mjs` exports a read-only function to evaluate through that browser's page-inspection API. It returns readiness, current errors, error history, focus coverage, camera, and scroll state.

For each distinct step/endpoint/target combination:

1. Select the title at `[data-step="<id>"] .step-title`. Select Before or After with `.comparison [data-side="before"]` or `[data-side="after"]`. Equal endpoints intentionally disable these controls.
2. Check `data-active-step` and `data-state` against the expected pair. Wait for `data-navigating`, `data-scrolling`, and `data-transitioning` to be `false`, then for `data-preview-settled="true"` or a `data-preview-error`. Waiting only for a settled frame can capture the wrong endpoint.
3. Read the probe. New `errorHistory` entries fail the check even if the current view has recovered. Each error records its step, scene, state, and side. Current errors clear when their condition no longer applies.
4. Inspect any `focusCoverage` below 1 in both endpoint frames. A partly visible annotation does not establish that its subject is readable. Check the actual labels and relationship at the delivered size, with overlays hidden.

Reuse checks for identical states and targets. This health pass does not need a screenshot of every step at every breakpoint.

## Communication and interaction

- Inspect a representative desktop frame, the hardest narrow frame, and each distinct subject or interaction type. Confirm the viewport actually applied to the tested tab.
- Check that the visible difference supports the stated decision. A change outside the focused subject does not establish that the subject changed. A reason without a visual delta can use the design as context with comparison disabled.
- Watch one representative transition forward and backward during scrolling. Confirm that the design goes directly to the target, stays opaque within an HTML scene, and visibly changes the relevant properties. Reverse before a transition finishes, then use keyboard navigation. End-state captures do not verify motion.
- Hold Before and After: each must show a precise endpoint immediately. Replay the change, then leave before it finishes; stale work must not restore the old decision. Test focus off, focus reset on a new decision, and a scene switch when present.
- Scroll through the story using the wheel, reach its last decision, and return to Overview. Confirm the initial state and camera return. Click-only navigation can conceal unreachable scroll positions. Check Previous/Next as a precise alternative.
- Open a full design once. Check the selected state, source controls, and absence of walkthrough overlays. A visual proposal does not establish an implemented product flow.

Keep material assumptions and open questions in the artifact. Preserve failed sequences; a passing replacement path does not validate the original. Recheck changed or failed cases instead of repeating unrelated capture loops.

## Viewer regression pass

```sh
node --test <skill-dir>/tests/*.test.cjs
python3 -m unittest discover -s <skill-dir>/tests -p 'test_*.py'
```

Exercise the generic scenarios in `tests/browser-scenarios.json`. Include a tall desktop and a narrow viewport for scroll reachability, small reversals near a boundary, and resizing or expanding evidence. Verify repeated endpoints, Replay cancellation, input persistence, and camera scroll remaining zero. A same-scene camera move must retain its aperture; check the pan or zoom in motion as well as the final crop.

Scenario actions marked `scroll` require wheel or touch input. Do not replace them with clicking a step; they test a different navigation path. `overview:true` expects an empty `data-active-step` at the top of the page.

`tests/fixtures/health.json` deliberately references a target absent on Before. It must produce a scoped error, clear it on After, and retain it in history. Its later steps cover clipped-target reporting, healthy recovery, a context-only decision, and breakpoint inheritance. This intentional failure is a regression fixture, not an authoring example.

## Native captures

Reuse matching simulator captures or an existing capture test. When new captures are needed, fix appearance, text size, simulator, data, and status bar for both revisions. Create output/log folders before launching a build, and use isolated revisions to preserve the person's checkout.

Use existing accessibility snapshots or control frames for target rectangles; record points versus pixels and capture scale. Inspect focused crops as well as complete screens. A still cannot establish animation, playback, or live hardware behavior.
