# Aura — AI Chatbot Workspace

Aura is a full-stack AI chatbot workspace built with Next.js, Express, Socket.IO, and MongoDB. It supports user authentication, persistent multi-conversation chat history, customizable assistant tone/language/theme, real-time Socket.IO sync, and configurable live AI via the **Groq Free API** (`openai/gpt-oss-120b` by default) or OpenAI.

![Aura desktop](docs/screenshots/desktop.png)

## Technology Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, `socket.io-client`
- **Backend**: Node.js 22+, Express 5, Socket.IO 4, Mongoose 8, JWT (`HttpOnly` cookies), `bcryptjs`, `zod`
- **Database**: MongoDB (production) / local JSON store (`STORAGE=file` for local development)
- **AI Provider**: Groq OpenAI-compatible API (`https://api.groq.com/openai/v1`) using `openai/gpt-oss-120b` by default, with optional OpenAI support and explicit `demo` mode
- **Package Manager**: `pnpm@10.30.3`
- **Deployment**: Single-container Docker deployment on Render (`Dockerfile` + `scripts/start-single.mjs`)

## Create a Free Groq API Key

1. Sign in or create a free account at [Groq Console](https://console.groq.com/keys).
2. Click **Create API Key**, give it a name (e.g., `aura-chatbot`), and copy the generated `gsk_...` key.
3. Keep the key private — place it only in your local `backend/.env` file or in Render's environment variables. Never commit it to GitHub or expose it in any `NEXT_PUBLIC_*` variable.

## Environment Variables

### Backend (`backend/.env` locally, or Render Environment tab in production)

| Variable | Default / Required Value | Description |
|---|---|---|
| `AI_MODE` | `live` | `live` for real AI responses, or `demo` for offline deterministic responses |
| `AI_PROVIDER` | `groq` | `groq` (default) or `openai` |
| `GROQ_API_KEY` | `<your-groq-api-key>` | Required when `AI_MODE=live` and `AI_PROVIDER=groq` |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Model ID sent to Groq |
| `GROQ_BASE_URL` | `https://api.groq.com/openai/v1` | Optional override for Groq API base URL |
| `OPENAI_API_KEY` | *(optional)* | Required only when `AI_MODE=live` and `AI_PROVIDER=openai` |
| `OPENAI_MODEL` | `gpt-4.1-mini` | Model ID used when `AI_PROVIDER=openai` |
| `NODE_ENV` | `development` / `production` | Set `production` on Render |
| `STORAGE` | `file` / `mongo` | `mongo` is required when `NODE_ENV=production` |
| `MONGODB_URI` | `mongodb://localhost:27017/aura` | MongoDB Atlas or local connection string |
| `JWT_SECRET` | `<32+ char random string>` | Required in production (at least 32 characters) |
| `FRONTEND_URL` | `http://localhost:3000` | Public frontend origin (e.g. `https://aichatbot-p1us.onrender.com`) |
| `API_PORT` | `4000` | Internal backend port in single-container Render deployment |
| `ADMIN_EMAIL` | *(optional)* | Email granted `admin` role upon registration |

### Frontend (`frontend/.env.local` locally)

- `NEXT_PUBLIC_API_URL=` *(leave empty so browser requests stay same-origin via Next.js rewrites)*
- `API_URL=http://127.0.0.1:4000` *(server-side rewrite target)*

## Local Setup & Development

1. Install **Node.js 22 LTS** and **pnpm 10.30.3** (`npm install -g pnpm@10.30.3`).
2. Install workspace dependencies:

```powershell
pnpm install --frozen-lockfile
```

3. Create local environment files:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
```

4. Edit `backend/.env` and configure Groq:

```dotenv
AI_MODE=live
AI_PROVIDER=groq
GROQ_API_KEY=your-groq-api-key
GROQ_MODEL=openai/gpt-oss-120b
```

*(For offline testing without an API key, set `AI_MODE=demo`.)*

5. Start both the Next.js frontend and Express backend:

```powershell
pnpm dev
```

Open **http://localhost:3000**, create an account, and start chatting.

## Production Build & Validation Commands

```powershell
# Run backend tests
pnpm test

# Build frontend for production
pnpm build

# Run single-container production supervisor locally (with backend/.env or env vars set)
node scripts/start-single.mjs
```

## Switching Between Groq and OpenAI & Changing Models

- **Use Groq (default)**:
  ```dotenv
  AI_MODE=live
  AI_PROVIDER=groq
  GROQ_API_KEY=<your-groq-api-key>
  GROQ_MODEL=openai/gpt-oss-120b
  ```
- **Change Groq model**: Update `GROQ_MODEL` (for example `openai/gpt-oss-120b` or `llama-3.3-70b-versatile`) and restart the backend.
- **Switch to OpenAI**:
  ```dotenv
  AI_MODE=live
  AI_PROVIDER=openai
  OPENAI_API_KEY=<your-openai-api-key>
  OPENAI_MODEL=gpt-4.1-mini
  ```
- **Offline demo mode**: Set `AI_MODE=demo` (no API key required).

## Render Deployment (Single Docker Web Service)

This project runs Next.js (on Render's assigned `PORT`) and Express + Socket.IO (on `API_PORT=4000`) inside one container using [Dockerfile](Dockerfile) (`app` stage) and [scripts/start-single.mjs](scripts/start-single.mjs).

1. Push your repository to GitHub (`main` branch). Ensure `.env` files are never committed.
2. In Render, configure one **Web Service** with:
   - **Environment / Language**: `Docker`
   - **Branch**: `main`
   - **Root Directory**: *(empty / repository root)*
   - **Dockerfile Path**: `./Dockerfile`
   - **Docker Build Context Directory**: `.`
   - **Docker Command**: *(empty)*
   - **Health Check Path**: `/api/health`
3. Set these **Environment Variables** in Render (keep your existing `MONGODB_URI` and `JWT_SECRET`):

```dotenv
NODE_ENV=production
STORAGE=mongo
API_PORT=4000
FRONTEND_URL=https://aichatbot-p1us.onrender.com
AI_MODE=live
AI_PROVIDER=groq
GROQ_API_KEY=<your-groq-api-key>
GROQ_MODEL=openai/gpt-oss-120b
MONGODB_URI=<your-mongodb-atlas-uri>
JWT_SECRET=<your-32-plus-char-jwt-secret>
```

4. Deploy using **Manual Deploy → Clear build cache & deploy**.

## Troubleshooting Common API Errors

| Error Message / Symptom | Likely Cause | Fix |
|---|---|---|
| `AI_MODE=live with AI_PROVIDER=groq requires GROQ_API_KEY.` | `GROQ_API_KEY` is missing or empty | Add a valid `GROQ_API_KEY` from [Groq Console](https://console.groq.com/keys) |
| `Groq API authentication failed. Please check the configured API key.` | Invalid or revoked `GROQ_API_KEY` | Generate a new key at `https://console.groq.com/keys` and update env vars |
| `The Groq rate limit was exceeded. Please try again in a moment.` | Free-tier requests/tokens per minute limit hit | Wait briefly and resend your message |
| `The Groq quota or billing limit has been reached.` | Account/org quota exhausted | Check usage and limits in Groq Console |
| `The configured Groq model is unavailable or unsupported.` | Invalid or deprecated `GROQ_MODEL` | Set `GROQ_MODEL=openai/gpt-oss-120b` |
| `The Groq request timed out. Please retry.` | Network delay or upstream slowdown | Retry the message |
| `Database storage is temporarily unavailable. Please retry.` | MongoDB Atlas unreachable or wrong `MONGODB_URI` | Verify `MONGODB_URI`, database user credentials, and Atlas Network Access (`0.0.0.0/0` or Render outbound IPs) |
| `Origin is not allowed.` (`403`) | `FRONTEND_URL` does not match the browser URL | Set `FRONTEND_URL=https://your-service.onrender.com` (no trailing slash) |

## Additional Documentation

- [Architecture and data flow](docs/ARCHITECTURE.md)
- [API reference](docs/API.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Testing notes](docs/TESTING.md)
