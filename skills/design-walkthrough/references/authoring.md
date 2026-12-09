# Authoring contract

The builder normalizes supported manifests into scenes. Existing exported files keep their embedded runtime until rebuilt.

## A scene is one coherent context

Keep global `states` and `steps`. Each scene owns a canvas, preview, and complete endpoint pair. State ids are unique across the document; a state names its scene. This avoids using one screen as the nominal original/final for an unrelated collection of screens.

```json
{
  "schemaVersion": "1.1.0",
  "title": "Keep the list with the conversation",
  "intro": ["Review the desktop and web changes in their own context."],
  "scenes": [{
    "id": "desktop", "label": "Desktop split view",
    "canvas": {"width": 800, "height": 440},
    "preview": {"type": "html", "file": "desktop.html"},
    "baselineState": "desktop-before", "finalState": "desktop-after"
  }],
  "states": [
    {"id": "desktop-before", "scene": "desktop", "label": "Original desktop bar"},
    {"id": "desktop-after", "scene": "desktop", "label": "Revised desktop bar"}
  ],
  "steps": [{
    "id": "list-home", "section": "Desktop", "title": "Keep the list with the conversation",
    "body": ["Move the session list to the chat bar. Its position now reflects its relationship to the conversation."],
    "comparison": {"before": "desktop-before", "after": "desktop-after"},
    "focus": [{"target": "session-list"}],
    "view": {"mobile": {"x": 24, "y": 40, "width": 390, "height": 180}}
  }]
}
```

For a single scene, the original root `canvas`, `preview`, `baselineState`, and `finalState` fields remain supported. Use `examples/multi-scene.json` for separate contexts and `examples/planner.json` for cumulative states.

## Decisions and text

Each step has exactly one `state` or `comparison`. A cumulative `state` can name `from`; otherwise its preceding state in the same scene supplies Before. A comparison supplies explicit endpoints. These endpoints define inspection and Replay. Navigation transitions from the currently visible design to the selected target. The sequence is editorial unless evidence establishes its chronology.

Use explicit endpoints when branching among variants; an implicit predecessor can show an unrelated change. For a rationale-only step, set `from` equal to `state`, or use identical comparison endpoints. Before/After and Replay are then disabled while the design provides context.

`intro` and `body` are arrays of paragraph strings or list blocks, such as `{"items":["One","Two"],"ordered":true}`. Narrative text is rendered as text. Use 20–40 words for most steps and one useful design reason. See writing.md.

On entry, the viewer selects After directly. Before/After shows a complete endpoint immediately and holds it until the reader leaves the decision. Revisit selects After again. Replay explicitly shows Before, then animates to After. The legacy `reveal` field is accepted but no longer changes entry behavior. Focus resets to visible on entry, remains off through same-step comparisons, and can be toggled with H.

## Frame the scene

`view` can contain `desktop` and `mobile` rectangles in full canvas coordinates. A single rectangle is shorthand for both. Step overrides inherit each breakpoint independently: a mobile-only override preserves the scene's desktop frame. When no mobile frame exists, desktop is the fallback. Full view temporarily restores the entire scene; Expand gives it the viewport.

Keep a shared camera through the comparison. Both endpoint subjects must fit the frame. Use a mobile detail view for tall captures when fitting the whole screen makes labels illegible. A useful crop may show a control and its neighbors rather than the whole application.

`canvas.maxScale` overrides the fit limit. Full scenes use a limit of 0.96; detail views can scale to 1.5 by default. `canvas.minTextSize` is an optional author hint about relevant source labels; it does not prove their legibility. `canvas.background` supplies the design canvas backing, not the surrounding editor chrome. Keep source corner radii and clipping in the preview; the viewer does not add a rounded frame over the design.

The presentation uses the bundled editor, panel, control, and typography tokens. `chrome.theme` can be `system` (default), `light`, or `dark`. This changes only the walkthrough chrome; each preview keeps its own styles and recorded theme.

## Prefer implementation-derived HTML

Reuse the real component's markup and styles, tokens, fonts, icons, and assets. Bundle a focused component with stable props into a classic-script HTML document. Verify parity with the implementation at matched dimensions and state. Merely placing screenshots inside HTML does not make the UI a live reconstruction.

The preview runs in a persistent sandboxed iframe with no parent DOM or network access. The builder inlines local CSS, scripts, images, and fonts. Paths must stay inside the manifest directory. Bundle modules, CSS imports, nested frames, and `srcset` first.

The bridge sets `document.documentElement.dataset.state`, resets variables from `preview.defaults`, applies `state.values`, and dispatches `walkthrough:state`. Its `event.detail` contains the selected state, `motion`, and the actual `reducedMotion` preference.

```html
<style>
.content { padding: 24px; transition: padding 300ms cubic-bezier(.22,1,.36,1); }
.content[data-final="true"] { padding: 16px; }
</style>
<section class="content" data-focus="content">...</section>
<script>
addEventListener('walkthrough:state', event => {
  document.querySelector('.content').dataset.final = String(event.detail.id === 'final');
});
</script>
```

Use CSS selectors, custom properties, or a complete rendering function. Every state variable needs a reset default. Preserve the reader's input separately from the visual preset; the iframe survives step changes.

`data-focus` names a visible target. Keep names unique among visible elements. The overlay follows its rendered geometry.

### Motion belongs to the preview

Keep stable elements for successive versions of the same scene. Reuse the source's motion, or define CSS transitions on the properties that explain the change. A spacing decision should visibly change spacing; scaling a wrapper also scales its text and obscures the real change. Keep local entrances and exits local. The viewer keeps the HTML frame opaque and reserves scene crossfades for a change of context. The legacy `data-animate` attribute adds no motion.

Use short, retargetable transitions, usually 150–350 ms. Let a reversal continue from the current visible position. Avoid competing animation owners, full-document rerenders, and `transition:all`. The bridge follows finite animations and updates focus geometry until they settle; infinite decorative animations do not block readiness.

The bridge suppresses CSS transitions for initial state and endpoint inspection with `.no-transition`. `.reduce-motion` reflects the system preference separately. If using JavaScript animation, honor `event.detail.motion`: apply the endpoint immediately when false. Cancel or retarget a previous animation when a new state arrives. Wheel, pointer, and keyboard story navigation use the same design transitions.

## Use captures when they are more faithful

Use `preview.type: "images"` with `preview.reason` explaining the choice. Each state has a local `file`; `kind` defaults to `image`, while `video` supplies native playback. Images and recordings are embedded. Prepare states on the declared canvas, with accurate labels. Captures support visible claims, not untested interactions.

Focus entries use exactly one named `target` or coordinate `rect`. `beforeFocus` can use the original endpoint's positions. `kind` is `box`, `vline`, or `hline`; `edge` selects a line's right/bottom edge. `radius` sets corners. Large boxes default to an outline; `outline:true` makes that explicit, and `outline:false` opts into a filled large box.

Before uses `beforeFocus` when supplied, otherwise `focus`. If a target is introduced only in After, choose a meaningful Before target or set `beforeFocus:[]`. A target's presence in the source HTML does not establish that it is rendered in every state.

```json
{"rect":{"x":40,"y":80,"width":240,"height":120},"outline":true,"radius":12}
```

## Put shared evidence in one place

`provenance` accepts `revisions`, paragraph `notes`, and `sources`. It appears once under About this comparison. A source has `id`, `title` or `note`, optional `href`, and optional `author` of `human`, `agent`, or `unknown`. Step `sources` reference those ids. Keep unique step evidence in `evidence` entries with `note` and optional `href`.

When a step mixes evidence types, use `claims`, such as:

```json
{"observation":{"status":"observed","source":"captures"},"rationale":{"status":"recorded","source":"d-013","author":"agent"}}
```

A status is `observed`, `recorded`, `inferred`, or `illustrative`. Legacy `origin` remains accepted, but separate claims can state who recorded a reason. Explain material uncertainty in the actual copy or evidence; metadata cannot repair an unsupported assertion.

## Open a full design

When an output path is supplied, each HTML scene gets a self-contained page in `<output-name>.designs/<scene-id>.html`. The toolbar link includes `#state=<selected-id>`. The full page initializes the same CSS values and component state, with no walkthrough chrome, focus overlays, or preview bridge. Opening the file directly defaults to that scene's final state.

Use `preview.openHref` to link to an existing or hosted full design instead. That URL is used unchanged. `preview.openHref:false` hides the link and suppresses the extra file for that scene.

Copy or host the `.designs` folder with the walkthrough to retain these links. The walkthrough itself still embeds everything needed for its own presentation. The lock records the standalone file hashes. For a host that publishes one file only, supply a valid hosted `openHref` or disable it; do not leave an inaccessible relative link.

Use the available browser's inspect, annotation, or comment features for further iteration. The skill does not require a separate tuning, inspection, or commenting library.

## Build and review

`build.py --check` validates data and paths without encoding media. It does not render previews or prove focus targets exist in each state. Warnings flag long copy, repeated notes, portrait framing, and unexplained image fallback. `--json` separates the passed static check from browser checks that have not run.

The walkthrough embeds all assets needed for its presentation. Its lock records viewer version, input/renderer/output hashes, and linked standalone design hashes. Image-only exports omit the HTML adapter and bridge; embedded HTML previews still need that internal bridge. Keep the source files for editing and the original failed paths in verification records.
