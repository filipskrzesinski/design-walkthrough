# Design walkthrough

Turn design changes into an interactive explanation of the decisions behind them. Start from completed work, screenshots, a diff, or a pull request. The skill can also guide refinement when asked.

The viewer includes animated design transitions, precise Before/After inspection, Replay, focused scenes, blue overlays that can be hidden, and full-design links. Its styles, scripts, fonts, and examples are bundled. Preview documents retain their own design.

## Install

For a user-level install in Codex and Claude Code:

```sh
npx skills add filipskrzesinski/design-walkthrough \
  --skill design-walkthrough --global --agent codex --agent claude-code
```

The installer requires Node.js 22.20 or later. Omit `--global` to install in the current project, or omit the `--agent` options to choose other agents.

To update or remove this user-level install:

```sh
npx skills update design-walkthrough --global
npx skills remove design-walkthrough --global --agent codex --agent claude-code
```

For a manual install, copy or link the complete `skills/design-walkthrough` folder into your agent's skills directory. Keep its assets and references together.

## Use

Ask the agent to use `design-walkthrough`, for example:

> Explain the design decisions in this PR as an interactive walkthrough.

> Compare the original and final flow. Show each decision at a useful scale.

> Refine this screen and explain the choices.

The [skill instructions](skills/design-walkthrough/SKILL.md) cover explanation, composition, faithful previews, and bounded verification.

## Repository format

The complete skill lives in `skills/design-walkthrough/`, with its instructions, viewer, examples, and references.

The layout follows the [Agent Skills format](https://agentskills.io/specification). Installation and update behavior follow the [Skills CLI reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md).

## Build an example

Python 3 and its standard library are sufficient:

```sh
python3 skills/design-walkthrough/scripts/build.py skills/design-walkthrough/examples/planner.json -o build/planner.html
```

Open `build/planner.html` in a browser. Keep `planner.designs/` beside it so the full-design links work. The lock file records the input, viewer, output, and standalone-design hashes.

## Verify

```sh
node --test skills/design-walkthrough/tests/*.test.cjs
python3 -m unittest discover -s skills/design-walkthrough/tests -p 'test_*.py'
```

Browser scenarios and state probes are included for use with the agent's available browser. The artifact requires no inspection or animation library.

The bundled Inter font includes its [license](skills/design-walkthrough/assets/viewer/fonts/Inter-OFL.txt).
