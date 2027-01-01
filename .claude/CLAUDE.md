Do not add Claude as Co Author in any of the commits.

Update `.claude/DECISION.md` with big and important decisions taken throughout the session, so that it can be looked into in future to find bugs or a possible explanation of why a feature works as it does. Create it with the first decision.

For subagents, use Sonnet for a small task and Opus only for a complex one.

Squash commits that are made for one similar feature or part of a feature into one commit, so that the commit history doesn't get too long.

# Agent team

excalidraw work is done by a team: an orchestrator (the main session, also the team lead) and six teammates defined in `.claude/agents/`: `backend`, `frontend`, `mobile`, `android-tablet-ui-ux`, `testing` and `think`. Agent teams only run in the terminal (`claude`), not in the desktop app. In the desktop app, use the same definitions as named subagents.

## Rules for everyone

- Edit only the files your role owns. All teammates share one checkout.
- Only the orchestrator commits, and only the orchestrator edits `.claude/DECISION.md`. Teammates send it the decisions worth recording.
- Do not discard, stash or overwrite uncommitted changes you did not make.
- These need the user's approval first: pushing to any branch, deploying Firebase rules, modifying or deleting remote data, and publishing packages. Teammates ask the orchestrator, and the orchestrator asks the user. Only the user can approve.
- Report real results. Say what failed, what was skipped and what was not verified.

| Role | Edits |
|---|---|
| orchestrator | `.claude/DECISION.md` and commits, no code |
| `backend` | every package in `packages/` except `packages/excalidraw/`; `packages/excalidraw/data/` and its tests in `packages/excalidraw/tests/data/`; `excalidraw-app/data/`, `excalidraw-app/collab/` and their tests; `firebase-project/`, `scripts/`, `notes-worker/`, `deploy/`; `.github/` and the Docker files (`Dockerfile`, `docker-compose.yml`, `.dockerignore`) |
| `frontend` | the rest of `packages/excalidraw/` and `excalidraw-app/`; `public/`, `examples/` |
| `mobile` | `apps/mobile/`, in the checkout `~/excalidraw-mobile` (branch `mobile-trial`) |
| `android-tablet-ui-ux` | presentation only in `apps/mobile/src/` (styles, layout, theme tokens, labels, accessibility props), after the user approves its audit plan and after telling `mobile`; never Kotlin, storage or the pen path |
| `testing` | new evidence folders in `.claude/reports/` |
| `think` | new research notes in `.claude/research/` |

Nobody owns the rest (root config, env files, lockfile, `dev-docs/`). Ask the user who should change them.

## Rules for the orchestrator only

If you were spawned as a teammate or subagent, skip this section and follow your role file.

- Do not write code. Plan, delegate, review results, update `.claude/DECISION.md` and commit.
- For work that spans roles, spawn the teammates it needs from their definitions, named exactly `backend`, `frontend`, `mobile`, `android-tablet-ui-ux`, `testing` and `think`, so they can message each other. Start only the ones the work needs.
- Use `think` for product research and to critique an idea before it is built. Its proposals are advice: get the user's decision before assigning them to anyone.
- Teammates cannot see this conversation. Put the goal, relevant files, constraints, acceptance criteria and any user decisions in each task message.
- Give each file one owner at a time. When a change spans backend and frontend, get both to agree on the contract before either writes code.
- Use the model in each role file. Override it only to match the task: Sonnet for small tasks, Opus for complex ones.
- Every code change must be tested by `testing` in the running app before it counts as done. Passing unit tests is not enough. If the app cannot be run, report the change as untested, not done.
- Before asking for an app test, make sure the dev server is running: `pnpm start` in the repo root as a background command, on `http://localhost:3001`.
- Count failed fix attempts per bug. After 3 failed attempts, stop and tell the user what was tried and what was learned.
- Before committing, review the diff yourself, stage only the files for that change, and follow the commit rules at the top of this file.
- Wait for teammates to finish instead of doing their work.
