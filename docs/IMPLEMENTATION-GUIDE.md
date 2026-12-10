# Build and understand every step

This guide follows the PDF's fourteen-day plan. The code is already written; use the sequence to learn it, reproduce it, or explain it during evaluation. Each day has a visible output and a check.

## Week 1 — Planning and core development

### Day 1 — Project setup and architecture

1. Read README and REQUIREMENTS.md. Identify the frontend, main API, database, AI provider, language service, and analytics service.
2. Install Node 22 and pnpm 10.30.3. Run `pnpm install --frozen-lockfile` in the root.
3. Create env files from the supplied examples. Run `pnpm dev` and visit localhost:3000.
4. For a new repository: `git init`, `git add .`, `git commit -m "Build Aura AI chatbot workspace"`. Create an empty remote repository in your account, add its URL with `git remote add origin YOUR_REPOSITORY_URL`, then push your branch. Confirm `.env`, `data`, and dependencies are ignored before committing.
5. Review frontend/app/layout.tsx, page.tsx, and next.config.mjs. Next.js prerenders the shell and rewrites API requests to Express.

**Explain:** Why is an API key never a NEXT_PUBLIC_ environment variable? Browser bundles are public; provider credentials belong only in the backend.

### Day 2 — Data design, backend, and authentication

1. Open models/index.js. Follow User → Session → Chat, with messages embedded in Chat.
2. Open config/store.js. Both adapters expose `all`, `one`, `put`, and `remove`; MongoDB connects through Mongoose.
3. Run MongoDB locally or create an Atlas database; choose STORAGE=mongo when ready.
4. Follow `/auth/register`: validate input, normalize email, hash password, save user, save session, sign JWT, set cookie.
5. Follow middleware/auth.js: verify JWT and session expiry, then load the account.

**Check:** Register, sign out, sign back in. An incorrect password must fail. `/api/chats` without cookies must return 401.

### Day 3 — AI integration

1. Open services/ai.js and controllers/chat.js.
2. Send a demo prompt. Notice the explicit demo label and fixed sample structure.
3. Configure OPENAI_API_KEY and AI_MODE=live for real generated responses. Keep the key private.
4. The provider request contains instructions, category/language, bounded history, and output limits. The response parser extracts output_text content.
5. Use the Postman collection or API.md curl examples to exercise the endpoint. Calls require a signed-in user's cookie and their chat UUID.

**Explain:** The model receives recent context; the database retains the whole bounded conversation. These are separate responsibilities.

### Day 4 — Frontend interface

1. Inspect the React state for current user, conversation list, active chat, prompt, request status, and dialogs.
2. Find the welcome cards, conversation list, message renderer, and composer.
3. Follow services/api.ts: first-party cookie credentials are included on fetch requests.
4. Inspect globals.css for design tokens, Tailwind import, layout rules, responsive breakpoints, and dark theme.

**Check:** Keyboard-send with Enter, newline with Shift+Enter; suggested prompts populate the composer. Narrow screens show a navigation drawer.

### Day 5 — Loading, authentication UI, and history

1. Sending a prompt immediately displays the user turn and a thinking indicator.
2. A first message opens signup/login if needed and keeps the pending draft.
3. A successful turn is saved as user + assistant messages. History title defaults to the first prompt.
4. Reopen, rename, export, search, or delete conversations. Refreshing must preserve stored chats.

**Check:** Sign in from another test account. You must not see the first account's history.

### Day 6 — Error handling and efficiency

1. Inspect Zod schemas, auth and message rate limiters, JSON body limit, timeout, and error middleware.
2. Temporarily use an invalid provider key in live mode. The UI should show a useful error and restore the draft; no fake AI reply is saved.
3. Review the owner/context-aware cache and its five-minute TTL / 500-entry bound.
4. Review unique indexes, session TTL, and owner/time index. Production never falls back from MongoDB to file.

**Explain:** A cached answer from another user or a different conversation context would be incorrect and potentially disclose private information, so both are in the key.

### Day 7 — End-to-end refinement

1. Run `pnpm test` and `pnpm build`.
2. Execute the browser verification script against a running app.
3. Check registration, login, chat, failure/retry, ratings, history persistence, and mobile layout.
4. Use docs/TESTING.md to distinguish tested behavior from features needing external credentials.

## Week 2 — Advanced features and deployment

### Day 8 — Real-time updates

1. Inspect app.js: Socket.IO authenticates the session cookie and joins owner and session rooms.
2. REST remains the only write path, so validation/rate limiting cannot be bypassed through a socket event.
3. Open the same chat in two tabs. A successful send in one updates the other through `chat:updated`.
4. Logout closes that session's sockets. Expiry timers also disconnect them.

**Explain:** Socket.IO supports WebSocket and HTTP polling. The supplied frontend uses polling for proxy compatibility; this is still bidirectional event delivery with no page reload.

### Day 9 — Personalization

1. Open Settings. Change assistant name, language, and appearance; save and reload.
2. Start a new conversation with casual, professional, or creative tone. A chat keeps the category it was created with.
3. Rate a response and check its saved state after reopening the chat.
4. Try microphone input and response read-aloud where browser permissions and voices permit.

**Check:** Language affects live model instructions; demo mode stays a clearly labeled sample.

### Day 10 — Security and performance

1. Trace owner checks on chat/feedback routes, bcrypt byte limits, cookie flags, and session revocation.
2. Review same-origin validation and exact CORS allowlist.
3. Set a strong JWT secret. Production requires MongoDB.
4. Run two same-owner new chats with identical first prompts to observe caching. A different owner's prompt cannot reuse that private entry.
5. Review horizontal-scaling needs in ARCHITECTURE.md before adding API instances.

### Day 11 — Administrator analytics

1. Set ADMIN_EMAIL before registering the intended local admin.
2. Open Usage & analytics. Counts derive from actual saved users/chats/messages.
3. Run Spring Boot and configure ANALYTICS_URL plus the internal token; the dashboard reports Spring Boot as its metrics engine.
4. Stop Java and reload analytics; the explicit Express fallback should still compute correct metrics.

**Explain:** Java receives only numeric/structural analytics data; it never needs full conversation content or account emails.

### Day 12 — Final tests and usability

1. Run Node, Python, Java, and browser checks.
2. Verify desktop, mobile portrait, long code responses, keyboard dialog navigation, and dark theme.
3. Exercise invalid input, provider timeout/error, unauthorized admin access, and foreign chat IDs.
4. Rebuild after any UI edit. Inspect screenshots for clipping/overlap; check mobile content can scroll above the composer.

### Day 13 — Deployment

1. Follow DEPLOYMENT.md for Vercel + Render/Railway/AWS + Atlas.
2. Set production secrets and exact public origin in the hosting provider, never in source control.
3. Keep Flask and Spring Boot private and token-authenticated.
4. Run a deployment smoke check: HTTPS login, secure cookie, live prompt, reconnect, persistence, ratings, admin access, and logout.

**Output:** A configured deployment in your own account. Hosting is not executed as part of this ZIP delivery.

### Day 14 — Documentation and next steps

1. Read the API reference, requirement map, architecture, and verification report.
2. Rehearse the presentation flow in PRESENTATION.md.
3. Use the calendar planner to draft a follow-up session; save it yourself in Google Calendar or import the ICS.
4. Review dataset preparation and production extensions in ROADMAP.md.
5. Gather feedback using the response ratings and use the results to prioritize improvements.
