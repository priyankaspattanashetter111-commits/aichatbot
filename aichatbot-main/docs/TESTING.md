# Verification report

Verified on 28 November 2026 in the supplied Windows workspace. Source is packaged without generated dependencies, user data, or secrets.

| Check | Result | Scope |
|---|---|---|
| Next.js production build | PASS | Next.js 16.4.6; compile, TypeScript, prerender |
| Node backend suite | PASS — 10 tests | Validation, cookies, auth, isolation, origin checks, persistence, sockets, feedback, admin role, logout, AI contract/cache/error |
| Flask tests | PASS — 3 tests | Service token, multilingual instructions, invalid language |
| Spring Boot Maven package | PASS — 2 tests | Java compilation, numeric aggregation, empty metrics, executable JAR packaging |
| Cross-service integration | PASS | Express → real Flask HTTP prompt endpoint; Express → real Spring Boot HTTP aggregation endpoint |
| Browser workflow | PASS | Headless Microsoft Edge / Chromium, desktop 1440×1000 and mobile 390×844 |
| Browser live sync | PASS | Authenticated connection through Next proxy; second tab receives another saved response without reload |
| Browser account/chat/settings | PASS | Signup, pending prompt, send, feedback, reload history, persisted dark theme/name |
| Calendar ICS | PASS | Form, download, event title in generated file |
| Dataset conversion | PASS | Sample JSON converted to validated JSONL; no training job submitted |
| Visual inspection | PASS | Desktop welcome, mobile welcome, conversation, dark mode, admin analytics, calendar dialog |

## Commands

```sh
pnpm test
pnpm build
python -m unittest discover -s services/nlp -p 'test_*.py'
mvn -f services/analytics/pom.xml package
```

For integrated services, start Flask and Spring Boot with the same INTERNAL_SERVICE_TOKEN, export NLP_URL, ANALYTICS_URL and that token for the backend, then run:

```sh
cd backend
node test/integration-services.mjs
```

For browser verification, install Playwright + Chromium as described in README, start the app, then run `node scripts/verify-ui.cjs`. Each run creates a fresh local test account unless E2E_EMAIL is provided; choose an unused address. The suite exercises the calendar's file export, so it does not save external calendar events. Screenshots are in `docs/screenshots`.

The provider contract test mocks the Responses API and verifies payload shape, text extraction, cache reuse, owner separation, and handling of 429 errors. It does not prove a particular live model is available to your account.

## Practical limits of verification

- MongoDB mode is implemented using Mongoose with unique/compound/TTL indexes, but a live MongoDB instance was unavailable here. Persistence and account-isolation tests ran against the file adapter. Validate MongoDB/Atlas connectivity with your configured deployment.
- Docker was unavailable here. Individual Node, Flask, and Spring Boot processes were built/run successfully; the full Compose build was not executed.
- No OpenAI key was supplied, so no paid/live generation request was made. Demo flows and a mocked live API contract were tested. Configure your own provider key and test a real answer.
- Voice recording/output depends on real microphone permissions, browser support, and available voices. Automated headless tests do not validate acoustic quality or consent dialogs.
- Google Calendar draft saving needs your own account and manual review; only the local ICS path was automatically tested.
- Desktop/mobile viewport checks ran in Chromium-based Edge, not a full Safari/Firefox/device farm. No formal WCAG/security audit or load test was performed.
- Deployment instructions and CI definitions are included; no GitHub remote, hosted environment, or cloud credentials were provisioned.

## Manual acceptance checklist

Before a demonstration: start all configured services, check /api/health, use a funded live provider key if demonstrating generated AI, verify your admin email bootstrap, and test microphone support in advance. Before public use: verify production cookie flags, Atlas authentication/network restrictions, reverse proxy rate-limit behavior, backups, data retention, identity verification, and deployment-specific socket routing.

## Reference documentation

Implementation checks used official [Next.js installation documentation](https://nextjs.org/docs/app/getting-started/installation), [Next.js trailing-slash proxy configuration](https://nextjs.org/docs/app/api-reference/config/next-config-js/skipTrailingSlashRedirect), and [Socket.IO server initialization](https://socket.io/docs/v4/server-initialization/). Refer to the included lockfile for the exact installed JavaScript dependency versions.
