---
name: design-walkthrough
description: Present design changes as an interactive explanation of decisions. Use for screenshots, versions, commits, diffs, PRs, completed design work, or a request to refine and explain a design. Supports visual design, UX, information architecture, and flows with source-matched HTML previews, focused scenes, and animated comparisons.
metadata:
  version: "1.5.0"
---

# Design walkthrough

Make the design decision clear in the scene and the copy. Use the bundled viewer; supply the work and the explanation. Present completed work as supplied unless the person also asks for refinement.

The bundled viewer styles the presentation. Keep preview styles, fonts, and assets faithful to the design being reviewed.

## Start with the decision

1. Identify the task, audience, scope, and whether the work is implemented, proposed, or mixed. Resolve exact revisions for a PR or diff. State a reasonable scope assumption; ask only when the choice would materially change the result.
2. Inspect the changed implementation and the relevant description or design record. Include recorded alternatives and review iterations when they explain the choice. Distinguish human intent, agent-recorded reasoning, and your own assessment.
3. Visually inspect one relevant bundled example, including a transition and its comparison endpoints. Use the planner for cumulative refinement, the dashboard for a complete screen, the slider for interaction, and the multi-scene example for separate contexts. Reading a manifest alone does not establish how its scene works.
4. Group the work by design question. A step may explain hierarchy, navigation, grouping, a flow, a system response, or a tradeoff. Related implementation edits can form one decision. Several variants of one decision can share a step.

Read [writing.md](references/writing.md) and [composition.md](references/composition.md) before authoring. They set the explanation and framing standard. Read [refinement.md](references/refinement.md) only when doing new design work.

## Plan a small story

Choose the subject, the visible delta, the reason that matters, and the context needed to understand it. A short outline in the chat or working notes is enough; do not create a separate planning document by default.

- Establish the problem when one exists. Then show the choice and its consequence. Use recorded alternatives when useful. Avoid forcing every retrospective into a fictional critique or chronological process.
- Use a coherent scene at a useful scale. Separate contexts when their task or frame differs; local platform variants can share a scene. Additional views must clarify a relationship.
- Keep the main copy near 20–40 words per step. Prefer a clear action and a useful reason. Put shared capture details and revision history in manifest provenance. A complex decision can need more; the copy warnings are prompts to edit, not hard limits.
- Prefer a few complete decisions over a long inventory of properties. Do not omit a distinct user-facing change just to reach a target count.
- Name what the comparison must show before building it. A rationale-only decision needs context, without an invented visual difference. Keep coupled changes together when an intermediate design would misrepresent the choice.

## Use a faithful preview

Prefer live HTML made from the real implementation. Reuse component markup, styles, tokens, icons, fonts, and assets. Bundle only the affected surface with stable props; avoid recreating the whole app or its services. Compare the rendered result with the implementation at matching dimensions and state before describing it as 1:1.

HTML around screenshots is still an image-backed preview. If HTML cannot match the source reliably, use the actual capture or recording and put the reason in `preview.reason`. Native controls and unavailable source are valid reasons. Do not substitute a loose visual imitation for a more accurate capture.

Use a separate scene for each coherent context, with its own canvas and endpoints. Add step-specific desktop/mobile views when fitting the full canvas makes the decision too small. A crop must preserve the relationship being explained. Keep Full view and Expand available for context. Use tight focus targets; large regions become outlines to preserve the design's colors.

Keep each HTML scene mounted. Define transitions on the elements that change, using the implementation's motion when available. Animate the relevant spacing, position, or local control change so the reader can follow it. Navigation moves directly to the selected target; Before/After holds an endpoint, and Replay plays the comparison. See the motion contract in authoring.md.

Read [authoring.md](references/authoring.md) for the manifest, scene, view, provenance, and preview contracts. Use the existing renderer unchanged for ordinary work.

```sh
python3 <skill-dir>/scripts/build.py <work-dir>/walkthrough.json --check
python3 <skill-dir>/scripts/build.py <work-dir>/walkthrough.json -o <work-dir>/walkthrough.html
```

The walkthrough is a portable HTML file with a hash record. For live HTML scenes, the builder also writes standalone designs in `<output-name>.designs/` and links to the currently selected state. Keep that folder with the walkthrough when copying or hosting it. The builder needs only Python's standard library. `--check` checks paths and content without encoding media or creating an export. Rebuild after changes so the hash record stays accurate.

## Show a result early

Build the first coherent scene and a representative comparison before capturing every variant or running a broad test sequence. Open it, check that the explanation and design agree, then share the draft link while completing the remaining work.

Reuse relevant captures and existing component previews when they match the compared revisions. Inspect owning components and decision records; avoid broad repository tours. Use the agent's browser or the project's existing browser automation. Do not install another browser stack by default. If neither is available, deliver a draft with visual verification marked incomplete.

## Verify the claim and the interaction

Use [verification.md](references/verification.md). Static validation checks the manifest and resources. A fast browser pass checks comparison endpoints for preview errors and clipped subjects. Inspect representative desktop and narrow frames, each distinct interaction type, and one transition in both directions. Check wheel-only navigation through the first and last decisions and back to Overview. Inspect raw designs with focus hidden.

The communication check is separate: can the reader locate the subject, read the relevant labels, and understand the change at the delivered size? A fitted canvas and visible narrative are insufficient.

Use the available browser's native inspection, annotation, or commenting features when the person wants to iterate or ask about a decision. Open the standalone design when a full page is more useful than the embedded preview. Tie feedback to the relevant decision and state, update the source preview or implementation, and rebuild. These features are optional browser capabilities; the artifact does not require an added inspection or tuning library.

Preserve failed sequences. A passing replacement path does not prove that the original path works. Report unresolved failures and limits plainly. Do not turn a change in the test into an unqualified success count.

For viewer changes, run the model/build tests and relevant browser regressions. For copy-only changes, rebuild and inspect the changed step; do not rerun the entire matrix without a reason.

Deliver the HTML with a brief account of the decisions and material evidence gaps. Keep the manifest and preview assets for revision. Stop temporary servers and launchers unless asked to keep them. Install globally or publish only when requested.
