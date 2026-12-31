# Deployment

This repository deploys with GitHub Actions and blue/green Docker Compose on a VPS behind nginx. It deviates from the workspace [shared deployment runbook](../../readme/DEPLOYMENT.md), which describes a Dokploy topology; the health checks, rollback practice, and environment rules still apply.

## Pipeline

- Push to `dev` (staging) or `master` (production), or manual dispatch, runs `.github/workflows/deploy.yaml`.
- CI builds, scans, and pushes the image to GHCR pinned by digest; the deployed container exposes its digest at `/api/version`.
- `scripts/deploy-remote.sh` starts the inactive blue/green container from `compose.yaml`, verifies it, switches the nginx upstream, then drains and stops the old container. `MODE=rollback` reverses the switch.
- Build-time `NEXT_PUBLIC_GOOGLE_AUTH_URL` and `NEXT_PUBLIC_API_URL` come from GitHub repository variables per environment; `.env.staging` and `.env.production` are committed reference values.
- The deploy script supports `MODE=rollback` using the saved previous color and image in the server state directory; the workflow does not expose a rollback input.

## Before deploying

GitHub secrets, variables, server nginx paths, and the one-time server setup are listed in [notes.md](../notes.md). Never commit secrets or `.env.local`.
