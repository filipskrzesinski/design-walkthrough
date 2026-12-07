# Design walkthrough

Turn design changes into an interactive explanation of the decisions behind them. Start from completed work, screenshots, a diff, or a pull request. The skill can also guide refinement when asked.

The viewer includes animated Before/After comparisons, focused scenes, blue overlays that can be hidden, and full-design links. Its styles, scripts, fonts, and examples are bundled. Preview documents retain their own design.

Current version: **1.3.1**.

## Install

The repository is private. Authenticate with an account that has access, using your existing Git credentials, GitHub CLI, or SSH. The installer reuses that authentication.

For a user-level install in Codex and Claude Code:

```sh
DISABLE_TELEMETRY=1 npx skills add filipskrzesinski/design-walkthrough \
  --skill design-walkthrough --global --agent codex --agent claude-code
```

This optional installer requires Node.js 22.20 or later. It keeps a shared copy under `~/.agents/skills/design-walkthrough` and links it into agent-specific locations where needed. Omit the `--agent` options to choose other agents.

For a project install, run the same command from the consuming project and omit `--global`. Commit the generated `skills-lock.json`; another checkout can restore it with `npx skills install`.

To pin this release, use `filipskrzesinski/design-walkthrough@v1.3.1` as the source. To preview discovery without installing:

```sh
DISABLE_TELEMETRY=1 npx skills add filipskrzesinski/design-walkthrough --list
```

To update or remove this user-level install:

```sh
DISABLE_TELEMETRY=1 npx skills update design-walkthrough --global
DISABLE_TELEMETRY=1 npx skills remove design-walkthrough --global --agent codex --agent claude-code
```

You can also clone the repository and copy or link the complete `skills/design-walkthrough` folder into your agent's skills directory. Keep its assets and references together. This manual path does not require Node.js; updates are manual.

## Use

Ask the agent to use `design-walkthrough`, for example:

> Explain the design decisions in this PR as an interactive walkthrough.

> Compare the original and final flow. Show each decision at a useful scale.

> Refine this screen and explain the choices.

The [skill instructions](skills/design-walkthrough/SKILL.md) cover explanation, composition, faithful previews, and bounded verification.

## Repository format

The distributable skill is entirely inside `skills/design-walkthrough/`. Its `SKILL.md` declares the name, description, environment requirements, and version. Supporting code, references, examples, and fonts travel with that folder. Repository installation instructions stay in this README.

The layout follows the [Agent Skills format](https://agentskills.io/specification). Installation, private authentication, and update behavior follow the [Skills CLI reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md).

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
