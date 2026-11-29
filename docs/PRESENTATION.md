# Presentation and viva guide

## A concise project introduction

“Aura is an AI chatbot workspace built with Next.js, React, and Tailwind CSS. Express handles authentication, conversation storage, AI orchestration, and Socket.IO updates. MongoDB persists users, sessions, and messages. Flask prepares language and tone instructions, and Spring Boot aggregates administrator analytics. The interface supports saved chats, personalization, voice, feedback, and calendar drafts.”

## Eight-minute demonstration

1. **Interface (1 minute):** Show welcome cards, clean layout, mobile drawer, and composer. Explain responsive design and keyboard controls.
2. **Authentication (1 minute):** Register or sign in. Explain password hashing, HttpOnly cookie, JWT, and revocable session storage.
3. **AI and real-time chat (2 minutes):** Choose professional/creative tone, send a prompt, show immediate user message and loading indicator, then answer. If no provider credentials are configured, explicitly say it is demo output. Show a second tab receiving an update.
4. **Persistence (1 minute):** Refresh, reopen a chat, search, rename, export. Mention owner checks and MongoDB indexes.
5. **Personalization (1 minute):** Rename the assistant, switch dark mode, choose language, rate an answer. Try speech only if browser support is available.
6. **Integrations and analytics (1 minute):** Show calendar draft/ICS, then role-protected real metrics. Explain Flask and Java service responsibilities.
7. **Engineering (1 minute):** Show passing tests, requirement map, architecture, environment examples, deployment instructions, and documented limits.

## Likely questions

**Why Next.js?** It provides routing, prerendering, bundling, production optimizations, and a same-origin API proxy around React. This project prerenders the shell; personal records are loaded only after authentication.

**Why Express plus Flask plus Spring Boot?** To cover all frameworks requested while giving each a clear job. A small production chatbot could use Express alone to reduce operational complexity. Services communicate through private token-authenticated HTTP APIs.

**JWT vs session?** JWT authenticates the signed claims; the matching server session record enables revocation. A valid signature alone does not override a deleted/expired session.

**Is Socket.IO always WebSocket?** No. Socket.IO can use polling or WebSocket. This frontend selects polling to work reliably through the same-origin Next proxy; the Express service supports upgrades if the deployment and client are configured for them. Updates are live without refresh.

**Does it stream tokens?** No. It delivers a completed response through Socket.IO and HTTP. Token streaming would require a separate delta event contract and cancellation handling.

**How does context work?** Recent messages are passed to the model with instructions for name, tone, and language. Persistence keeps up to 400 messages per chat; the model sees at most the last 24 for cost/context control.

**How are secrets protected?** Provider key, JWT secret, database URI, and service token are server environment variables, excluded from source control. Only public API origin configuration may be browser-visible.

**How is caching safe?** Keys include user scope, full bounded context, instructions, model, and mode; entries expire and are capped. This avoids sharing private answers across users.

**What do analytics measure?** Saved users/chats, assistant response count, mean end-to-end generation time, rated-positive percentage, cache hits, and conversation categories. Demo timing can be near zero because no model runs.

**What is actually trained?** Nothing is automatically trained. A script validates and prepares consented JSONL examples. You can train a supported model in your provider account, evaluate it, then configure its model ID. Training incurs separate provider requirements/costs.

**How does Google Calendar integration work?** A prefilled draft URL or portable ICS file. The user confirms the event. The app does not silently write to a calendar or hold OAuth credentials.

**How would you scale?** Separate message documents, cursor pagination, background generation jobs, distributed rate limits/cache, Redis Socket.IO adapter, observability, retention, verified identity, and robust idempotency.
