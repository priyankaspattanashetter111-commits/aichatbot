# Aura — AI Chatbot Workspace

A thoughtful, responsive AI workspace based on the eight-page **AI Chat Bot** project brief. Includes the complete source, setup guides, API reference, a fourteen-day implementation walkthrough, verification scripts, and UI screenshots.

![Aura desktop](docs/screenshots/desktop.png)

## Start here

**Fastest local demo (no paid API or database account):**

1. Install **Node.js 22 LTS** and **pnpm 10.30.3** (`npm install -g pnpm@10.30.3`).
2. Extract the entire ZIP, then open a terminal in `aura-chatbot`.
3. Run these commands:

```powershell
pnpm install --frozen-lockfile
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
pnpm dev
```

On macOS/Linux use `cp` instead of `Copy-Item`. On Windows, after installing prerequisites, you can also double-click **START-WINDOWS.cmd**.

4. Open **http://localhost:3000**. Choose a prompt or enter your own. Create an account when prompted, then send the message.
5. Local mode uses a JSON file at `backend/data/aura.json`. It persists accounts and conversations. It is an explicit demo adapter, not MongoDB. With an empty JWT_SECRET, restarts sign users out; set a persistent random secret to keep sessions across restarts.
6. Stop with **Ctrl+C**.

**Demo replies are deterministic labeled examples. They do not call an AI model.** Switch to live mode below for generated answers. Internet access is needed for dependency installation and live AI.

## Connect real AI

Edit `backend/.env`:

```dotenv
AI_MODE=live
OPENAI_API_KEY=your-own-key
OPENAI_MODEL=gpt-4.1-mini
JWT_SECRET=your-random-secret-with-at-least-32-characters
```

Restart the backend. The API key stays on the server. Your provider account must have access to the configured model and sufficient quota. The Responses API receives the latest 24 messages and the selected tone/language; generated text is saved and delivered over authenticated Socket.IO. Calls have a 45-second timeout. Failed calls preserve the draft for retry and do not save a half-finished conversation turn. This version delivers each completed response in real time; it does not stream individual tokens.

## Use MongoDB

Create a local MongoDB database or an Atlas cluster. Set:

```dotenv
STORAGE=mongo
MONGODB_URI=mongodb://localhost:27017/aura
```

For Atlas, use the connection string issued to your database user. Encode special characters in credentials. Never commit that string. Restart the API. Mongoose creates indexed User, Session, and Chat collections. MongoDB mode does not silently fall back to file storage when the database is unavailable. Local file data is not automatically migrated.

## Run every technology together

Install Docker Desktop with Compose. In the root folder:

```powershell
Copy-Item .env.example .env
```

Replace `JWT_SECRET` and `INTERNAL_SERVICE_TOKEN` with different random values. To generate one: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Optionally set `ADMIN_EMAIL` to your email **before registering it**. Then:

```powershell
docker compose up --build
```

Open **http://localhost:3000**. This starts **Next.js + Tailwind, Node.js + Express + Socket.IO, MongoDB + Mongoose, Flask, and Spring Boot**. Flask prepares multilingual prompts; Spring Boot computes administrator metrics from anonymized numeric inputs. MongoDB has a named volume. Use `docker compose down` to stop without deleting it. This Compose configuration binds the website to localhost and uses development cookies for HTTP; follow the deployment guide before internet hosting.

Without Docker, start Flask with Python 3.12 (`pip install -r services/nlp/requirements.txt`, then `python services/nlp/app.py`) and Spring Boot with Java 21+/Maven 3.9+ (`mvn -f services/analytics/pom.xml spring-boot:run`). Export the same `INTERNAL_SERVICE_TOKEN` to all three services. In `backend/.env`, set `NLP_URL=http://localhost:5001` and `ANALYTICS_URL=http://localhost:8081`. With neither URL set, Express runs independently. A configured but unavailable Flask service produces a retryable error. Analytics explicitly reports a local fallback if Java is unavailable.

## Features

- Account creation, login/logout, bcrypt password hashes, signed JWT in HttpOnly cookie, revocable server sessions.
- Authenticated real-time conversation updates; REST writes share validation and rate limiting.
- Saved, searchable conversations; category filtering, rename, delete with confirmation, Markdown export.
- Markdown messages with code blocks and tables, loading indicators, clear errors, retryable drafts.
- Casual, professional, and creative tones; assistant name, six response languages, persisted light/dark preferences.
- Response ratings, copy, browser speech recognition, and speech synthesis. Voice availability depends on browser, permissions, and installed voices.
- Calendar planner: opens a Google Calendar draft or downloads an ICS event. The user reviews and saves it; no calendar OAuth token is collected.
- Administrator dashboard: users, conversations, responses, average response latency, rating ratio, cache hits, category distribution. Metrics come from saved records.
- Owner-scoped, context-aware bounded response cache, security headers, CORS/origin checks, length limits, MongoDB indexes, private internal service tokens.
- Optional custom-model workflow: validated JSONL dataset preparation and model ID configuration. No automatic model training or paid training job is run.
- Responsive layouts, mobile drawer, keyboard sending (Shift+Enter for newline), dialog focus trapping, reduced-motion styles, accessible control labels.

## Administrator access

Set `ADMIN_EMAIL` in `backend/.env` (or root `.env` for Compose), restart, then register that email. The server assigns the role; clients cannot self-promote. The **Usage & analytics** navigation item appears only for admins. Existing users are not automatically promoted by an environment change. For production, bootstrap the intended admin before opening public registration or use a verified identity provider; email ownership verification is not included in this educational project.

## Project structure

```text
aura-chatbot/
├── frontend/                 Next.js App Router + React + Tailwind CSS
│   ├── app/                  Workspace UI, layout, global design system
│   ├── components/           Markdown renderer and calendar planner
│   └── services/             Typed API client and shared frontend types
├── backend/src/
│   ├── config/               Environment and file/MongoDB repositories
│   ├── models/               Mongoose User, Session, Chat/message schemas
│   ├── middleware/           Authentication and origin checks
│   ├── controllers/          Conversation orchestration
│   ├── routes/               REST API and validation
│   └── services/             OpenAI, caching, analytics integrations
├── services/nlp/             Python + Flask prompt service
├── services/analytics/       Java + Spring Boot metrics service
├── scripts/                  Browser verification, dataset preparation
├── docs/                     Architecture, API, steps, deployment, QA
├── .github/workflows/ci.yml  Node, Python, and Java checks
├── compose.yaml              Full local multi-service stack
└── START-WINDOWS.cmd         Windows starter
```

JWT is the brief's chosen authentication option; MongoDB is its chosen database option. NextAuth and Supabase are alternatives in the brief and are discussed in the requirement map rather than added as competing sources of authentication or storage.

## Validation

```sh
pnpm test
pnpm build
python -m unittest discover -s services/nlp -p 'test_*.py'
mvn -f services/analytics/pom.xml test
```

Browser checks: install Playwright in the workspace (`pnpm add -Dw playwright` and `pnpm exec playwright install chromium`), start the app, then run `node scripts/verify-ui.cjs`. Use a fresh test account. Optional `E2E_EMAIL` selects an email; preconfigure it as ADMIN_EMAIL to test the admin screen. `PLAYWRIGHT_EXECUTABLE_PATH` may point to a compatible installed Chromium/Edge binary. The script writes screenshots to `docs/screenshots`.

## Read and present the project

- [Step-by-step fourteen-day guide](docs/IMPLEMENTATION-GUIDE.md)
- [PDF requirement coverage](docs/REQUIREMENTS.md)
- [Architecture and data flow](docs/ARCHITECTURE.md)
- [API reference and curl examples](docs/API.md)
- [Deployment and operational guidance](docs/DEPLOYMENT.md)
- [Testing evidence and limitations](docs/TESTING.md)
- [Presentation and viva guide](docs/PRESENTATION.md)
- [Future enhancements and custom model workflow](docs/ROADMAP.md)

The source is provided as a project ZIP. No cloud account was created, no paid API/training request was made, and no production deployment is included. Dependencies and generated build folders are intentionally omitted from the ZIP; the lockfile makes installation reproducible.
#   a i c h a t b o t  
 