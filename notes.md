- Make crop area bigger, avoid placing "drag to draw" and difficulty easy medium hard on top of the character design
- Make an arrow to scroll the list of talents left/right

Implemented blue/green Docker CI/CD. Plan updated at docs/superpowers/plans/2026-11-16-ci-cd-hardening.md; no commit or push.
GitHub secrets — add
- SSH_HOST_FINGERPRINT — server host key fingerprint
- GHCR_USER — owner of the read-only registry token
- GHCR_TOKEN — token with only read:packages

Keep the existing secrets:
- HOST
- USER
- SSH_KEY
- PROD_DEPLOY_PATH
- STAGING_DEPLOY_PATH

GitHub variables — add/move
- NEXT_PUBLIC_GOOGLE_AUTH_URL_PROD
- NEXT_PUBLIC_GOOGLE_AUTH_URL_STAGING
- NEXT_PUBLIC_API_URL_PROD
- NEXT_PUBLIC_API_URL_STAGING

Important: move the two NEXT_PUBLIC_GOOGLE_AUTH_URL_* values from secrets to variables. GitHub does not allow the secrets context in a reusable workflow with block, and these URLs are public by definition because they are baked into the client bundle. Do not hardcode them in YAML.
No sensitive values are literal in the workflow. GITHUB_TOKEN is automatic and is used only by CI to push; the server gets the read-only GHCR_TOKEN. The blue/green ports and Nginx paths are non-sensitive and live in the workflow/script.
Server setup required before pushing dev
1. Create /etc/nginx/holodle/{staging,production}-upstream.conf pointing initially to PM2 ports 3002 and 3001.
2. Include /etc/nginx/holodle/*.conf from the Nginx http block.
3. Change the site configs to proxy_pass http://holodle_staging_app; and proxy_pass http://holodle_production_app;, then nginx -t && nginx -s reload.
4. Add the passwordless sudoers rule for exactly /usr/sbin/nginx -t and /usr/sbin/nginx -s reload.
5. Install Docker Engine + Compose v2.17+, add the deploy user to the docker group, and create <DEPLOY_PATH>/state and <DEPLOY_PATH>/scripts.
6. Keep PM2 running through the first Docker deploy. Deploy staging first, verify Nginx switched to green 3004, then delete PM2 staging. Repeat for production green 3003, then delete PM2 production and pm2 unstartup if Holodle is the last PM2 workload.
Files added/changed
- Added: Dockerfile, .dockerignore, .nvmrc, compose.yaml, scripts/deploy-remote.sh, .github/workflows/ci.yml
- Modified: package.json, next.config.js, .github/workflows/deploy.yaml
Verification
- pnpm lint: 0 errors, 22 pre-existing warnings
- pnpm typecheck: pass
- pnpm test: pass
- Docker image built and ran healthy as non-root user nextjs
- actionlint: pass
- shellcheck: pass
- docker compose config: pass