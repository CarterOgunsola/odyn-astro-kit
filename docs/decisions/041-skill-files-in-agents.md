# 041. Skill files live in .agents/skills

Date: 2026-12-24

Status: accepted

## Context

The `@odyn/*` packages have rules their types cannot show: register every listener for teardown, use the one frame clock, hold the transition cover until an engine is ready. A coding tool that has not read them writes a second frame loop. `.claude/` is ignored in this repository (local tooling), so skill files there would never reach a clone.

## Decision

One `SKILL.md` per package group in `.agents/skills/`: `odyn-core` for lifecycle, conductor, engines and reveal, `odyn-devkit` for the dev kit. Codex and Cursor load that folder themselves. `AGENTS.md` lists the files for every other tool, and `CLAUDE.md` already imports `AGENTS.md`. `init --handoff` removes `.agents/` and `packages/devkit/AGENTS.md` with the other agent files.

## Consequences

No new dependency. A change to a package's API or rules updates its skill file in the same commit. Revisit if a tool stops reading `.agents/skills`.
