# REST and Socket.IO reference

Local base: `http://localhost:4000/api` directly, or `http://localhost:3000/api` through the Next.js proxy. Requests and responses use JSON. Account endpoints issue an HttpOnly `aura_session` cookie. Send that cookie on all protected routes. There are no bearer tokens in browser storage.

## Endpoints

| Method | Path | Input / result | Access |
|---|---|---|---|
| GET | /health | status, storage, aiMode, model, service configuration | Public |
| POST | /auth/register | `{name,email,password}` → `{user}` + cookie | Public, rate limited |
| POST | /auth/login | `{email,password}` → `{user}` + cookie | Public, rate limited |
| GET | /auth/me | `{user}` excluding password hash | Signed in |
| POST | /auth/logout | Revoke session, clear cookie, disconnect its sockets | Signed in |
| PATCH | /preferences | `{botName,theme,language}` → `{user}` | Signed in |
| GET | /chats | `{chats:[]}` metadata, sorted most recently updated | Owner only |
| POST | /chats | `{category}` → `{chat}` (201) | Signed in |
| GET | /chats/:id | `{chat}` including messages | Owner only |
| PATCH | /chats/:id | `{title}` → `{chat}` | Owner only |
| DELETE | /chats/:id | `{ok:true}`, idempotent | Owner only |
| POST | /messages | `{chatId,content}` → saved `{chat}` | Owner only; 15/min |
| PATCH | /chats/:id/messages/:messageId/feedback | `{rating:-1|0|1}` → `{ok:true}` | Owner's assistant message |
| GET | /admin/analytics | Counts, mean latency, positiveRate, cacheHits, categories, engine | Admin only |

Valid category: `casual`, `professional`, `creative`. Theme: `light` or `dark`. Languages: English, Hindi, Spanish, French, German, Japanese. Name 2–60 characters, bot name 1–30, password 10+ characters and at most 72 UTF-8 bytes, content 1–8,000 trimmed characters. Chat title 1–80 characters.

Errors: `{ "error": "Human-readable explanation" }`. Status codes: 400 validation/JSON, 401 missing/invalid session, 403 denied origin/role, 404 unknown/foreign resource, 409 duplicate email, 413 large body, 429 rate limit, 503 provider/service failure. A failed generation does not save its user or assistant turn, allowing safe manual retry. Requests lack an idempotency key, so do not automatically replay a successful or ambiguous send.

## curl walkthrough

These examples use a cookie jar named cookies.txt. In Windows PowerShell use `curl.exe` to avoid legacy curl aliases and write JSON to a file if your shell changes quotes. Alternatively import the included Postman collection.

```sh
curl -c cookies.txt -H 'Content-Type: application/json' -d '{"name":"Alex Example","email":"alex@example.com","password":"choose-a-long-password"}' http://localhost:4000/api/auth/register
curl -b cookies.txt -H 'Content-Type: application/json' -d '{"category":"professional"}' http://localhost:4000/api/chats
```

Copy the returned chat's `id` into CHAT_UUID:

```sh
curl -b cookies.txt -H 'Content-Type: application/json' -d '{"chatId":"CHAT_UUID","content":"Explain event-driven architecture"}' http://localhost:4000/api/messages
curl -b cookies.txt http://localhost:4000/api/chats
curl -b cookies.txt http://localhost:4000/api/chats/CHAT_UUID
curl -b cookies.txt -X POST http://localhost:4000/api/auth/logout
```

## Socket.IO

Namespace `/`, default path `/socket.io`. Handshake must present the session cookie and allowed Origin. The server joins `user:<UUID>` and `session:<UUID>` itself; clients cannot request another room. Event `chat:updated` carries a complete committed chat. There is no public write event. On receipt, replace the current chat by matching ID and refresh history metadata. Session expiry/logout disconnect sockets.

The app uses HTTP polling through Next.js for platform compatibility. A reverse proxy with Upgrade forwarding can enable the client's default upgrade transport if required. Socket.IO must run on the persistent Express server, not inside a Vercel function.

## Internal services

Both require `X-Service-Token` matching INTERNAL_SERVICE_TOKEN:

- Flask `POST :5001/prepare` with `{botName,language,category}` → `{instructions}`. `GET /health` is public and contains no user data.
- Spring Boot `POST :8081/aggregate` with `{users:number,chats:[{category,messages:[{role,latencyMs,feedback,cached}]}]}` → metrics. `GET /health` reports status.

These ports should remain private in deployment. Responses are JSON; the main API sets a five-second internal call timeout.
