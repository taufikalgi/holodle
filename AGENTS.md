# AGENTS.md

## Project

Holodle is a Next.js 16 App Router app written in TypeScript with Tailwind CSS. Game data comes from the Go backend API through `NEXT_PUBLIC_API_URL`, and `NEXT_PUBLIC_GOOGLE_AUTH_URL` points at the backend Google login route.

The Node version is pinned in `.nvmrc`, and the pnpm version in `package.json`. Use `corepack pnpm` when the global pnpm does not match.

## Workspace standard

- Shared process: [`../readme/CONVENTIONS.md`](../readme/CONVENTIONS.md).
- Stack and versions: Next.js 16.4.6, React ^19.2.4, TypeScript ^5, Tailwind CSS ^3.4.1; Node 24.22.3 (`.nvmrc`), pnpm 10.30.3 (`packageManager`).
- Deviations: the integration branch is `master` (not `main`), and `dev` is a long-lived staging branch; `.github/workflows/deploy.yaml` deploys on pushes to `master` (production) and `dev` (staging).
- Local skills: none in this repository.
- Implementation notes: follow [`../readme/IMPLEMENTATION_NOTES.md`](../readme/IMPLEMENTATION_NOTES.md); non-trivial changes update their `impldocs/` note and index in the same branch and pull request.

## Setup

From the repository root:

```bash
corepack pnpm install
cp .env.example .env.local
corepack pnpm dev
```

Set both variables in `.env.local` before starting the app. Never commit `.env.local`.

## Verification

Run these before claiming a change is complete:

```bash
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
```

CI runs lint, typecheck, and test on every pull request. `pnpm test` runs the `src/lib/*.check.ts` assertion scripts.

Run from `holodle-web/`: install `corepack pnpm install --frozen-lockfile`, run `corepack pnpm dev`, test `corepack pnpm test`, lint `corepack pnpm lint`, typecheck `corepack pnpm typecheck`, build `corepack pnpm build`, production serve `corepack pnpm start`, format `corepack pnpm format`.

Deploy: pushes to `master` or `dev`, or a manual dispatch, run `.github/workflows/deploy.yaml`, which builds the image in CI and runs the blue/green deploy in `scripts/deploy-remote.sh` with `compose.yaml` and Nginx upstreams.

## Risky paths and operations

- `.env.local`, `.env.staging`, `.env.production`: read at build time; `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_GOOGLE_AUTH_URL` are baked into the client bundle. Never commit `.env.local`.
- `contracts/http-contract.json`: mirrors the backend contract; contract changes must update both repositories.
- Deploy pipeline: `scripts/deploy-remote.sh`, `.github/workflows/deploy.yaml`, `compose.yaml` (blue/green switch and Nginx upstream writes).
- `Dockerfile`, `next.config.js`, `src/app/api`: production build and CSP behavior; do not commit third-party media (CONTRIBUTING.md, NOTICE.md).

## Workflow guardrails

- **Plan first, code second.** When a change involves writing or updating a plan
  (e.g. `docs/*-plan.md`), update that plan document BEFORE making any code
  changes. Do not edit source files until the plan is updated and the user has
  signed off.
- **Plan gating — STOP after plan.** After writing/updating a plan to
  `docs/superpowers/plans/*.md`, STOP. Present the plan summary and explicitly
  ask for sign-off. Do not write source code until the user replies with
  `approved` / `proceed` / `build it`. A single message containing both
  "write the plan" and "build it" does NOT count as approval — treat it as
  plan-only and wait. Keep `plan` mode read-only (no `write`/`edit`/`bash`) until
  approval is given and mode is switched to `build`.
- **Separate intents.** Planning and execution are distinct intents. Use two
  separate user messages: one to create/update the plan, one to execute it.
  Do not treat "write it" as "write + build".
- **Review before commit.** Never run `git commit` (or `git add` + commit) on
  source changes without first showing the user the code/diff and getting their
  explicit go-ahead. Present the changes, then wait for approval.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
