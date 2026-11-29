# Deploy in your own account

The delivered ZIP is local source. These steps require hosting accounts, MongoDB credentials, and (for live mode) a funded AI provider account. Provider dashboards/plans can change; verify their current requirements before choosing a plan.

## Recommended topology: Vercel + persistent API + Atlas

1. Push the source to your Git provider. Never push `.env`, database content, or keys.
2. Create an Atlas cluster and application database user with access only to the application database. Configure the network allowlist for your backend's egress; use private networking where possible. Enable backups for important data.
3. Create an Express web service on Render or Railway. Use the repository root as the build context, Node 22, `pnpm install --frozen-lockfile` as build, and `node backend/src/server.js` as start. The platform provides PORT; the server binds 0.0.0.0. Health path: `/api/health`.
4. Set backend environment variables: `NODE_ENV=production`, `STORAGE=mongo`, `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, `AI_MODE=live`, `OPENAI_API_KEY`, `OPENAI_MODEL`, and the exact frontend `FRONTEND_URL` (e.g. `https://your-app.vercel.app`, without a trailing slash).
5. Create the Vercel frontend project. Use `frontend` as project root, install with `pnpm install --frozen-lockfile` from the monorepo, build with `pnpm build` within frontend. Enable access to workspace files outside the root if the dashboard requires it.
6. Set server-side frontend `API_URL=https://your-api-host` **before building**. Leave NEXT_PUBLIC_API_URL empty to keep all browser API calls first-party. Next.js rewrites are generated at build time; rebuild after changing API_URL.
7. Deploy the frontend. Its public URL must equal the backend's FRONTEND_URL. Test `/api/health` through the frontend domain.
8. The proxy forwards Set-Cookie from the API; with HTTPS and production mode the cookie must show Secure + HttpOnly + SameSite=Lax. Avoid cross-site browser fetch by retaining the proxy.
9. Set ADMIN_EMAIL before initial signup of the intended administrator. This project has no email verification; bootstrap the admin before opening signup publicly.

Flask and Spring Boot can run as private Docker services using their Dockerfiles. Set the same strong INTERNAL_SERVICE_TOKEN on API, NLP, and analytics. Configure API NLP_URL and ANALYTICS_URL to their private addresses. Do not expose a MongoDB, NLP, or analytics port to the public internet. When running Flask on Windows without containers, use its development server for local checks only; Gunicorn is for Linux/container deployment.

### Render / Railway notes

Use a persistent process for Socket.IO and ensure the service plan supports long-lived requests. The supplied browser uses polling, so a WebSocket upgrade is optional. On a free service with sleep/cold starts, a slow first response can time out; use an always-on plan for reliable evaluation. Confirm provider proxy behavior and configure Express `trust proxy` only for known infrastructure if deploying behind a forwarded proxy; auth rate limiting uses IP and should be verified against that topology.

### AWS option

Build the `api` Docker target and push it to your own ECR repository. Run it in ECS/Fargate behind an HTTPS ALB with a health check on `/api/health`. Use Secrets Manager/parameter injection for secrets. Keep MongoDB Atlas access restricted to backend egress. Run Flask/Java as private ECS services with service discovery. Run Next.js separately (e.g. Vercel or its `web` image). For multiple API replicas add Redis-backed rate limits/cache plus Socket.IO adapter and routing support. Current in-memory coordination is designed for one API process.

## Docker deployment caveats

The supplied Compose file is a **localhost demonstration stack**, using HTTP, development cookie settings, and a private MongoDB container without authentication. Its only published port binds to 127.0.0.1. For production add a TLS reverse proxy, set production environment and public origin, use authenticated MongoDB/Atlas, configure secrets, backups, resource limits, and health checks. The web Docker target builds its rewrite for `http://api:4000`; adjust the Dockerfile API_URL before building a different topology. Runtime API_URL alone cannot rewrite an already-built Next.js routing manifest.

## Smoke check after deployment

Create an ordinary account; log out/back in; send a live prompt; verify real provider output (no DEMO badge); reopen after refresh; test second-account isolation; rate and export; check dark mode; inspect analytics with the admin; confirm logout revokes cookie and socket access. Test a temporary provider failure and rate limit. Inspect server logs for status, never prompt bodies or keys.

## Operations and limits

Start with one API replica. MongoDB sessions expire automatically, but account/chat retention is not automatically purged. Add a retention/deletion policy and backups suited to your application. Provider quota and output costs are controlled by your account; prompts/output/context are bounded in code. Dependency lockfiles are included; review updates/security advisories before a public launch. This is an educational project with tested core flows, not an audited commercial service.

Official references: [Next.js deployment](https://nextjs.org/docs/app/getting-started/deploying), [Vercel monorepos](https://vercel.com/docs/monorepos), [Render Node Express](https://render.com/docs/deploy-node-express-app), [Railway deployment](https://docs.railway.com/guides/deploy), [Atlas connection](https://www.mongodb.com/docs/atlas/connect-to-your-cluster/), [Socket.IO reverse proxies](https://socket.io/docs/v4/reverse-proxy/).
