# Design walkthrough

Turn design changes into an interactive explanation of the decisions behind them. Start from completed work, screenshots, a diff, or a pull request. The skill can also guide refinement when asked.

The viewer includes animated Before/After comparisons, focused scenes, blue overlays that can be hidden, and full-design links. Its styles, scripts, fonts, and examples are bundled. Preview documents retain their own design.

Current version: **1.3.0**.

## Install

Clone this private repository using an account with access. Copy or link the complete `skills/design-walkthrough` folder into the user-level skills directory used by the agent. Keep its assets and references together.

Common locations:

- Codex: `~/.codex/skills/design-walkthrough`
- Claude: `~/.claude/skills/design-walkthrough`
- Shared agents: `~/.agents/skills/design-walkthrough`

## Use

Ask the agent to use `design-walkthrough`, for example:

> Explain the design decisions in this PR as an interactive walkthrough.

> Compare the original and final flow. Show each decision at a useful scale.

> Refine this screen and explain the choices.

The [skill instructions](skills/design-walkthrough/SKILL.md) cover explanation, composition, faithful previews, and bounded verification.

## Build an example

Python 3 and its standard library are sufficient:

```sh
python3 skills/design-walkthrough/scripts/build.py skills/design-walkthrough/examples/planner.json -o build/planner.html
```

Open `build/planner.html` in a browser. Keep `planner.designs/` beside it so the full-design links work. The lock file records the input, viewer, output, and standalone-design hashes.

## Verify

```sh
node --test skills/design-walkthrough/tests/model.test.cjs
python3 -m unittest discover -s skills/design-walkthrough/tests -p 'test_*.py'
```

Browser scenarios and state probes are included for use with the agent's available browser. The artifact requires no inspection or animation library.

The bundled Inter font includes its [license](skills/design-walkthrough/assets/viewer/fonts/Inter-OFL.txt).
