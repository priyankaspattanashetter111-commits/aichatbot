# Architecture

## Components and their responsibilities

| Component | Technology | Responsibility |
|---|---|---|
| Browser workspace | Next.js 16, React 19, TypeScript, Tailwind 4 | Responsive chat UI and settings |
| Same-origin proxy | Next.js rewrites | Forward /api and /socket.io to Express; keep cookies first-party |
| Main API | Node.js, Express 5 | Accounts, authorization, chat operations, validation, rate limits |
| Live delivery | Socket.IO 4 | Deliver committed conversations to authenticated user rooms |
| Persistence | MongoDB 8, Mongoose 8 | Users, expiring sessions, conversations and embedded messages |
| AI provider | OpenAI Responses API | Generate contextual responses |
| Language preparation | Flask / Python | Produce validated language and tone instructions |
| Metrics | Spring Boot / Java | Aggregate anonymized activity/performance metrics |

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js proxy
    participant E as Express API
    participant M as MongoDB
    participant F as Flask
    participant O as OpenAI
    B->>N: POST /api/messages + HttpOnly cookie
    N->>E: Forward request
    E->>M: Validate session, user, chat ownership
    E->>F: Prepare tone/language instructions (internal token)
    F-->>E: Instructions
    E->>O: Bounded history + instructions
    O-->>E: Completed answer
    E->>M: Save user and assistant messages together
    E-->>B: Socket.IO chat:updated to owner room
    E-->>N: JSON chat result
    N-->>B: Display committed conversation
```

If NLP_URL is unset, Express prepares instructions locally. If AI_MODE=demo, the provider step returns a labeled fixed example. Socket.IO delivery and the HTTP result contain the same chat; the frontend replaces state by ID rather than appending duplicate messages. Polling transport is selected for compatibility with the Next.js proxy and Vercel; Socket.IO can use true WebSockets when deployed behind an upgrade-capable reverse proxy. Responses arrive without page reload in either transport.

## Data model

User: UUID, name, normalized unique email, bcrypt password hash, role, preferences (botName/theme/language), createdAt.

Session: UUID JWT jti, userId, expiresAt. MongoDB TTL cleans expired sessions; middleware checks expiry independently, so delayed TTL cleanup never extends access.

Chat: UUID, userId, title, category, createdAt/updatedAt, embedded messages. Each message has UUID, role, content, timestamp, rating, provider, latency, cache marker. A compound `(userId, updatedAt)` index supports owner history. IDs and emails have unique indexes. Chats are bounded at 400 messages and generation sends at most 24 contextual messages to limit provider cost.

## Security decisions

JWTs use HS256 with an explicit issuer and seven-day expiry. The HttpOnly cookie uses SameSite=Lax and Secure in production. A server session record enables logout revocation. No auth token or provider key is stored in browser localStorage. Production startup rejects file storage and weak/missing JWT secrets. Passwords have a 72-byte upper bound to avoid bcrypt truncation.

The API checks ownership on every conversation read/write and feedback endpoint. All chat writes go through an authenticated REST route with 15 requests per minute per user. Auth endpoints allow 20 attempts per 15 minutes per IP. JSON has a 24 KB ceiling; prompts allow 8,000 characters. Helmet and exact-origin CORS apply. Unexpected origins cannot mutate resources or establish sockets. Frontend Markdown does not allow raw HTML; external links use noopener/noreferrer. Request content is not logged.

Connected sockets are owner rooms. The browser disconnects on logout/account change. Session authentication occurs when a socket connects. A server timer disconnects it at session expiry; logout also closes every socket in that session room. Local single-process rate limits and cache are not distributed; use Redis and the Socket.IO Redis adapter before running multiple API replicas. File mode is one process only and unsuitable for production.

## Cache and analytics

Cache keys hash owner ID, bounded conversation context, instructions, model, and mode. Maximum 500 entries, five-minute TTL. This prevents cross-user leakage and avoids reusing a response with a different context. Repeated prompts in a new chat for the same user can hit the cache. No shared public answer cache is used.

Admin analytics count real saved records. Only category, assistant/user role, duration, cache flag, rating, and total user count go to Spring Boot; emails and conversation text do not. The internal shared token authenticates Flask and Java requests. The dashboard reports the active analytics engine and its fallback. Mean latency includes cache responses and is measured in Express; it is not a provider-only benchmark.

## Engineering tradeoffs

Next.js statically prerenders the workspace shell; personalized data loads only after session verification. Flask and Java are separated to demonstrate all technologies requested; Express alone is a simpler operational choice for a small app. Embedded messages simplify atomic two-message commits, at the cost of pagination and long-chat scalability. Migrate messages to their own collection and use cursor pagination for large deployments. Password recovery, verified email, billing, attachments, persistent distributed jobs, and token streaming are outside this version.
