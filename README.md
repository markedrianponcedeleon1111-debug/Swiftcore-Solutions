# Swiftcore Solutions

A full-stack web system: **Next.js (React) frontend + Node/Express backend + PostgreSQL database**, deployed as **Vercel (frontend) + Railway/Render (backend + DB)**.

This repo is a monorepo:

```
swiftcore-solutions/
├── frontend/   → Next.js app (what users see, installable as a PWA)
└── backend/    → Node/Express API (auth, messaging, admin, database access)
```

## Why this stack

- **Next.js** — React framework with built-in routing, server-side rendering, and easy PWA support. Deploys natively to Vercel.
- **Node/Express** — separate API server, so the backend can be scaled, secured, and hosted independently from the frontend (important once we add WebSockets for real-time chat).
- **PostgreSQL** — relational database, strong data integrity for users/messages/relationships (foreign keys between users, conversations, groups, files), and works well with Railway/Render's managed Postgres.
- **Vercel + Railway/Render** — Vercel is purpose-built for Next.js (free tier, instant deploys from GitHub). Railway/Render host the Express API + Postgres together, also with GitHub auto-deploy.

## Development Roadmap (phases)

Each phase will be built, tested, and confirmed with you before moving to the next.

| # | Phase | Status |
|---|-------|--------|
| 1 | Project setup | ✅ Done |
| 2 | Database setup (schema, connection) | ✅ Done |
| 3 | User registration | ✅ Done |
| 4 | Login system | ✅ Done |
| 5 | Authentication & persistent sessions ("remember this device") | ✅ Done |
| 6 | Modern GUI shell | ✅ Done |
| 7 | User dashboard | ✅ Done |
| 8 | Messaging system (1-on-1, real-time) | ✅ Done |
| 9 | Group chat | ✅ Done |
| 10 | File sharing | ✅ Done |
| 11 | Admin dashboard | ✅ Done |
| 12 | Security hardening | ✅ Done |
| 13 | PWA installation | ✅ Done |
| 14 | Testing | ✅ Done |
| 15 | GitHub setup | ✅ Done |
| 16 | Online deployment | Next |
| 4 | Login system | Pending |
| 5 | Authentication & persistent sessions ("remember this device") | Pending |
| 6 | Modern GUI shell (nav, layout, branding) | Pending |
| 7 | User dashboard | Pending |
| 8 | Messaging system (1-on-1, real-time) | Pending |
| 9 | Group chat | Pending |
| 10 | File sharing | Pending |
| 11 | Admin dashboard | Pending |
| 12 | Security hardening | Pending |
| 13 | PWA installation | Pending |
| 14 | Testing | Pending |
| 15 | GitHub setup | Pending |
| 16 | Online deployment | Pending |

## Phase 2: Database

The full schema lives in `backend/src/db/migrations/001_init.sql` and covers every table the requirements call for:

| Table | Purpose |
|---|---|
| `users` | Accounts, profiles, role (user/admin), status |
| `user_devices` | "Remember this device" — stores a **hashed** refresh token per device, never the raw token |
| `password_resets` | Forgot-password tokens |
| `login_attempts` | Powers login rate limiting / lockout after repeated failures |
| `conversations` | Both 1-on-1 and group chats |
| `conversation_participants` | Who's in a conversation, and their role (`member` / `group_admin`) |
| `messages` | Chat messages, text or file |
| `message_reads` | Read receipts → drives unread indicators |
| `files` | Shared photos/videos/documents, linked to a message |
| `notifications` | New message, added-to-group, etc. |
| `activity_logs` | Audit trail for security and the admin dashboard |

Design notes:
- All primary keys are UUIDs (`gen_random_uuid()`) — safer to expose in URLs than sequential integers, and collision-safe across environments.
- `role` on `users` (`user`/`admin`) is a plain column checked server-side on every protected route — the frontend never decides who's an admin.
- Nothing stores plaintext passwords or raw tokens — only `password_hash` and `refresh_token_hash`.
- Foreign keys use `ON DELETE CASCADE`/`SET NULL` appropriately so deleting a user or conversation doesn't leave orphaned rows.

### Applying the schema

1. Create a Postgres database (locally, or a free one on Railway/Render).
2. Put its connection string in `backend/.env` as `DATABASE_URL`.
3. From `backend/`, run:
   ```bash
   npm install
   npm run migrate
   ```
   This creates a `schema_migrations` tracking table and applies `001_init.sql`. Safe to re-run — already-applied migrations are skipped.
4. Start the backend (`npm run dev`) and visit `http://localhost:5000/api/health` — you should see `"database": "connected"`.

## Phase 3: User Registration

**New files:**
- `backend/src/validators/auth.validator.js` — validation rules (name, phone, email, password strength, confirm-password match)
- `backend/src/models/user.model.js` — all `users` table queries
- `backend/src/controllers/auth.controller.js` — registration logic
- `backend/src/routes/auth.routes.js` — `POST /api/auth/register`
- `backend/src/middleware/rateLimiters.js` — limits registration attempts per IP
- `backend/src/utils/activityLogger.js` — writes to `activity_logs`
- `frontend/src/pages/register.js` — the sign-up form
- `frontend/src/lib/validation.js` — client-side mirror of the backend rules (instant feedback)
- `frontend/src/lib/api.js` — shared fetch helper
- `frontend/src/components/FormField.js` — reusable input with error display

**Small edits:**
- `backend/package.json` — added `bcryptjs`, `express-validator`, `express-rate-limit`
- `backend/src/routes/index.js` — mounted `/api/auth`
- `backend/src/server.js` — added `app.set('trust proxy', 1)` so real client IPs are recorded correctly on Railway/Render (needed for rate limiting and activity logs)
- `frontend/src/pages/index.js` — added a "Create an account" link

**How validation works:**
- **Client-side** (`validation.js`) gives instant feedback with no server round trip — but it's a UX convenience only, never trusted for security.
- **Server-side** (`auth.validator.js`) is the real gate — every request is re-validated regardless of what the frontend already checked, since a request could come from anywhere, not just this frontend.
- Rules: full name = letters/spaces/hyphens/apostrophes only; phone = digits with optional `+` prefix, 8–15 digits; email = standard format; password = 8+ characters with uppercase, lowercase, number, and special character; confirm password must match.
- Duplicate email/phone are checked against the database before insert, and return a clear `409 Conflict` with a field-specific message.
- Passwords are hashed with **bcrypt** (12 salt rounds) before ever touching the database — the plaintext password is never stored or logged.
- Every successful registration writes an entry to `activity_logs`.

**Testing it:**
1. Run `npm install` again in `backend/` (new dependencies were added).
2. Make sure the backend and database are running (`npm run dev` in `backend/`).
3. Run `npm run dev` in `frontend/`, go to `http://localhost:3000/register`, and submit the form.
4. Try registering the same email twice — you should get "An account with this email already exists."

## Phase 4: Login System

**New files:**
- `backend/src/utils/jwt.js` — signs/verifies the session token
- `backend/src/utils/cookies.js` — sets the httpOnly session cookie consistently
- `backend/src/utils/mailer.js` — placeholder mailer (logs reset links to the console until a real email provider is connected)
- `backend/src/middleware/auth.middleware.js` — `requireAuth` and `requireAdmin`, used to protect routes going forward
- `backend/src/models/loginAttempt.model.js` — tracks failed logins per identifier, powers the lockout
- `backend/src/models/passwordReset.model.js` — reset token generation/validation
- `frontend/src/pages/login.js`, `forgot-password.js`, `reset-password.js`
- `frontend/src/lib/authContext.js` — app-wide "who's logged in" state

**Small edits:**
- `backend/package.json` — added `jsonwebtoken`, `cookie-parser`
- `backend/src/server.js` — added `cookie-parser` middleware
- `backend/src/routes/auth.routes.js` — added `/login`, `/logout`, `/me`, `/forgot-password`, `/reset-password`
- `backend/src/controllers/auth.controller.js` — added the 5 new handlers
- `backend/src/models/user.model.js` — added `findByEmailOrPhone`, `updatePassword`, `updateLastLogin`
- `backend/src/validators/auth.validator.js` — added validation rules for the new endpoints
- `backend/src/middleware/rateLimiters.js` — added `loginLimiter`, `forgotPasswordLimiter`
- `backend/.env.example` — added `SESSION_COOKIE_NAME`, `SESSION_TOKEN_TTL`
- `frontend/src/pages/_app.js` — wrapped the app in `AuthProvider`
- `frontend/src/pages/index.js` — shows logged-in state + logout button

**How it works:**
- Login accepts **either email or phone** + password (`findByEmailOrPhone`).
- On success, a JWT is issued and stored in an **httpOnly, secure (in production), sameSite cookie** — never in `localStorage`, so it can't be stolen via XSS, and it's sent automatically by the browser.
- **Lockout:** failed attempts are recorded in `login_attempts`. After 5 failures for the same identifier within 15 minutes, further attempts are blocked regardless of whether the password is correct, with a clear "try again in X minutes" message. This is layered under a broader IP-based rate limit (30 attempts / 15 min) that catches bots hitting many different accounts.
- **Timing-attack defense:** even when the identifier doesn't match any account, the login flow still runs a bcrypt comparison against a dummy hash, so response time doesn't leak whether an account exists.
- **Forgot password:** always returns the same generic message ("if an account exists...") whether or not the email is registered, so the endpoint can't be used to enumerate accounts. The actual reset link is currently logged to the backend console (`[DEV MAILER]`) since no real email provider is connected yet — swap `utils/mailer.js` for a real provider (Resend, SendGrid, SES) before going live.
- **Reset tokens** are single-use, expire after 30 minutes, and — like passwords — only their hash is stored, never the raw token.
- **`requireAuth`** middleware (used by `/me` and `/logout` already, and every protected route from here on) checks the cookie, confirms the account is still `active`, and attaches `req.user`. **`requireAdmin`** layers on top, checking `req.user.role` from the database record — never from anything the client sends.

**What's intentionally not in Phase 4 yet:**
- "Remember this device" beyond the browser session — that's Phase 5, which will add a separate long-lived refresh token so users stay logged in across visits, not just within one session.

**Testing it:**
1. `cd backend && npm install` (new deps), make sure `.env` is set, then `npm run dev`.
2. `cd frontend && npm run dev`, register an account (or reuse one from Phase 3 testing), then go to `/login`.
3. Try wrong password 5 times in under 15 minutes — you should get locked out.
4. Try `/forgot-password`, then check the backend terminal for the `[DEV MAILER]` log line with the reset link, and use it at `/reset-password?token=...`.
5. After logging in, the homepage should show "Logged in as ..." with a working logout button.

## Phase 5: Persistent Sessions ("Remember This Device")

**New files:**
- `backend/src/utils/tokens.js` — shared random-token + hash helper (also refactored `passwordReset.model.js` to use it instead of duplicating the logic)
- `backend/src/models/device.model.js` — everything about remembered devices: create, rotate, revoke, revoke-all

**Small edits:**
- `backend/src/utils/cookies.js` — now manages **two** cookies: the short-lived access-token cookie and a new long-lived refresh-token cookie, scoped to `/api/auth` only
- `backend/src/controllers/auth.controller.js` — `login` now accepts `rememberDevice`; added `refresh`; `logout` revokes the device; `resetPassword` now revokes *all* devices
- `backend/src/routes/auth.routes.js` — added `POST /refresh`
- `backend/src/validators/auth.validator.js` — `rememberDevice` is an optional boolean on login
- `backend/.env.example` / `config/env.js` — added `REFRESH_COOKIE_NAME`, `REFRESH_TOKEN_TTL_DAYS`
- `frontend/src/pages/login.js` — added the "Remember this device" checkbox
- `frontend/src/lib/authContext.js` — on load, if there's no valid session it now tries a silent refresh before showing the user as logged out

**How "remember this device" actually works:**
1. User logs in with the checkbox ticked.
2. Backend generates a random refresh token, stores only its **hash** in `user_devices` (never the raw token), and sends the raw token to the browser in a long-lived (30-day) httpOnly cookie.
3. Next time the user opens the app — even after closing the browser — the short access-token cookie is gone, so `/api/auth/me` fails. The frontend automatically calls `/api/auth/refresh`, which reads the refresh cookie, finds the matching device, and silently issues a brand-new access token. The user never sees a login screen.
4. Every refresh **rotates** the refresh token (issues a new one, invalidates the old), so a token can't be reused indefinitely if it ever leaked.
5. If the checkbox is **not** ticked, no refresh token is issued at all, and the access cookie is a true browser-session cookie — closing the browser logs the user out, exactly like a site without "remember me."
6. Logging out revokes that specific device's token. Resetting a password revokes **every** remembered device for that account, since the old password may have been compromised — matches the requirement that users "should still be required to authenticate again when necessary."

This is also what browser password managers like Google Password Manager expect: normal `<input type="password">` fields with standard autocomplete attributes, which the login/register forms already use, so Chrome will offer to save/fill credentials without any extra work.

**Testing it:**
1. Log in with "Remember this device" checked, then fully close the browser (not just the tab) and reopen `localhost:3000` — you should land on the homepage still logged in, no login screen.
2. Log out — reopening should now require login again.
3. Log in with the checkbox **unchecked**, close and reopen the browser — you should be logged out (this proves the distinction is actually working).
4. Try `/forgot-password` → reset the password → confirm that a device you'd remembered before is now logged out too.

## Phase 6: Modern GUI Shell

**New files (all in `frontend/src/components/` unless noted):**
- `Logo.js` — shows your real logo automatically once added (see below); falls back to a text wordmark until then
- `Avatar.js` — colored initials avatar (used until profile photos exist), with an online/offline dot
- `Button.js` — one consistent button component (primary/secondary/danger/ghost variants, loading state)
- `Loading.js` — spinner + full-page loading state
- `EmptyState.js` — consistent "nothing here yet" UI for empty lists (conversations, files, etc. in later phases)
- `Navbar.js` — responsive top navigation: logo, nav links, notification bell, user menu, and a mobile hamburger menu
- `Footer.js`
- `Layout.js` — wraps a page in Navbar + Footer; every page from here on uses this
- `UserMenu.js` — avatar dropdown with Dashboard/Admin/Log out
- `NotificationsMenu.js` — bell icon dropdown (placeholder empty state; wired to real data in Phase 8)
- `frontend/src/lib/toastContext.js` — global toast notifications (`useToast().showToast('message', 'success' | 'error' | 'info')`), available anywhere in the app

**Small edits:**
- `frontend/src/pages/_app.js` — added `ToastProvider`
- `frontend/src/pages/index.js` — rebuilt as a real landing page (hero, features, CTA) using `Layout`, instead of the plain debug page from Phase 1
- `frontend/src/pages/login.js`, `register.js`, `forgot-password.js`, `reset-password.js` — added the logo at the top of each card for consistent branding (these stay as focused standalone cards without the full nav, which is standard for auth screens)
- `frontend/src/styles/globals.css` — added a small fade-in animation used by toasts

**About the logo:**
Drop your actual Swiftcore Solutions logo file into `frontend/public/` named exactly **`logo.svg`** or **`logo.png`** — the `Logo` component picks it up automatically everywhere it's used (navbar, auth pages) with zero code changes. Until then, a clean "S" mark + text wordmark placeholder is shown so the layout still looks finished.

**Design notes:**
- Everything routes through Tailwind's `brand` color (set in `tailwind.config.js`) — update that one place once your real brand color is known, and the whole app follows.
- The navbar shows Dashboard/Messages links only when logged in, and the mobile menu collapses them behind a hamburger under `sm`/`md` breakpoints — tested down to phone width.
- `UserMenu` links to `/dashboard` and `/admin`, which don't exist as real pages yet (Phases 7 and 11) — clicking them will 404 for now, that's expected until those phases land.

## Phase 7: User Dashboard

**New files:**
- `backend/src/controllers/user.controller.js` — account profile + device management
- `backend/src/routes/user.routes.js` — `GET /api/users/me`, `GET /api/users/me/devices`, `DELETE /api/users/me/devices/:deviceId` (all require login)
- `frontend/src/components/RequireAuth.js` — wraps a page to redirect to `/login` if no one's signed in; used by `dashboard.js` and every protected page from here on
- `frontend/src/components/StatCard.js`
- `frontend/src/pages/dashboard.js` — the actual dashboard

**Small edits:**
- `backend/src/models/device.model.js` — added `revokeDeviceById` (scoped to the requesting user, so you can only revoke your own devices)
- `backend/src/routes/index.js` — mounted `/api/users`
- `frontend/src/pages/login.js` — now redirects back to whatever page you were trying to reach (`?next=...`) after logging in, instead of always going to the homepage

**What's on the dashboard:**
- Welcome header with avatar and member-since date
- Stat cards for conversations, unread messages, groups, and files shared — these are placeholder zeros for now since messaging/groups/files don't exist yet; they'll show real numbers once Phases 8–10 are built, and nothing needs to change on this page for that to happen
- Account overview (name, email, phone, role)
- **Signed-in devices** — a real, working feature: every device you've checked "Remember this device" on shows up here (pulling from the `user_devices` table built in Phase 5), and you can sign any of them out remotely with one click

**How route protection works:**
`RequireAuth` redirects unauthenticated visitors to login — but that's a UX convenience, not the actual security boundary. The real protection is `requireAuth` on the backend (Phase 4/5), which every one of these API routes goes through independently. Bypassing the frontend redirect would just get you a loading spinner and 401s, never real data.

**Testing it:**
1. Log out, then visit `http://localhost:3000/dashboard` directly — you should be bounced to `/login`, and after logging in, land back on `/dashboard`.
2. Log in with "Remember this device" checked on two different browsers (or one normal + one incognito) — both should appear in "Signed-in devices."
3. Click "Sign out" on one — reload that other browser and confirm it's now logged out too.

## Phase 8: Real-Time Messaging

This is the first phase using **WebSockets** (via Socket.io), not just regular HTTP requests — needed so messages, typing, and online status update instantly without the browser polling the server.

**New backend files:**
- `src/models/conversation.model.js` — direct (1-on-1) conversations, participant checks, the sidebar list query (last message + unread count + other user's info, all in one query)
- `src/models/message.model.js` — create, paginate (cursor-based, for infinite scroll later), mark-read
- `src/controllers/conversation.controller.js` + `src/routes/conversation.routes.js` — REST endpoints for listing conversations and loading message history
- `src/realtime/socket.js` — the Socket.io server: authenticates each connection using the same session cookie as regular requests, tracks who's online, and handles the real-time events (see below)

**New frontend files:**
- `src/lib/socket.js` — one shared WebSocket connection for the whole app, connected only while logged in
- `src/lib/time.js` — timestamp formatting
- `src/components/ConversationListItem.js`, `MessageBubble.js`, `MessageInput.js`, `NewConversationModal.js`
- `src/pages/messages.js` — the full chat UI: conversation sidebar + chat panel, responsive down to phone width (the panels swap instead of squeezing side-by-side on small screens)

**Small edits:**
- `backend/package.json` — added `socket.io`, `cookie`
- `backend/src/server.js` — now creates an explicit `http.createServer(app)` so Socket.io can attach to the same server, instead of `app.listen(...)` directly
- `backend/src/controllers/user.controller.js` / `routes/user.routes.js` — added `GET /api/users/search` (find people to message)
- `frontend/package.json` — added `socket.io-client`
- `frontend/src/lib/authContext.js` — connects the socket on login, disconnects on logout
- `frontend/src/pages/dashboard.js` — the Conversations/Unread stat cards now show real numbers and link to Messages

**How the real-time layer works:**
- Every socket connection is authenticated the same way as regular API requests — it reads the session cookie during the handshake and rejects the connection if it's missing or invalid. There's no separate, weaker auth path for sockets.
- Each user joins a private room (`user:<id>`) and a room per conversation they're in (`conversation:<id>`). Sending a message emits it only to that conversation's room — nobody outside the conversation ever receives it, enforced server-side by checking `isParticipant` before anything happens.
- **Sending** happens over the socket (`message:send`), not a REST POST — this is what makes delivery instant instead of "send, then wait for the recipient to refresh."
- **Read receipts / unread badges**: opening a conversation fires `message:read`, which marks every message in it as read for you and refreshes the sidebar's unread badge in real time — for both people, not just the one who opened it.
- **Online/offline status**: tracked in the `users.is_online` column, updated on socket connect/disconnect, and broadcast only to people who share a conversation with that user (not the whole app) — checked via `broadcastPresence`.
- **Typing indicator**: a lightweight, unstored `typing` event, debounced on the frontend so it doesn't fire on every keystroke.
- If a message arrives for a conversation you don't have open, the sidebar just re-fetches and re-sorts — you'll see the new preview and unread badge without needing to click in.

**Testing it (needs two accounts):**
1. `cd backend && npm install` (socket.io), `cd frontend && npm install` (socket.io-client).
2. Register two accounts (or reuse existing ones), log in as each in **two different browsers** (or one normal + one incognito) side by side.
3. From one account, click "+ New" on `/messages`, search for the other account, and start a conversation.
4. Send a message — it should appear instantly on the other screen, no refresh.
5. Start typing (without sending) — the other screen should show "Typing..." under the name.
6. Check the online dot next to their avatar, then log the other account out — the dot should flip within a second or two.

## Phase 9: Group Chat

Group chats reuse everything from Phase 8 — same `conversations`/`messages` tables (a group is just `conversations.type = 'group'`), same socket events for sending/receiving. What's new is **membership management**: who's in a group, and who can change that.

**New frontend files:**
- `src/components/NewGroupModal.js` — search, multi-select members, name the group, create
- `src/components/GroupInfoPanel.js` — side panel: member list with roles, rename (admin-only), add/remove members (admin-only), promote/demote admins, leave group

**Small edits:**
- `backend/src/models/conversation.model.js` — added `createGroup`, `renameGroup`, `addParticipant`, `removeParticipant`, role management, `listParticipantsWithUser`; the sidebar query (`listForUser`) now includes groups, not just direct chats
- `backend/src/controllers/conversation.controller.js` / `routes/conversation.routes.js` — added group create, list/add/remove members, rename, and role-change endpoints
- `backend/src/realtime/socket.js` — added helpers so REST endpoints can push real-time updates: instantly joining/removing a member's open browser tabs from a group's socket room, and notifying affected users their conversation list changed
- `frontend/src/components/ConversationListItem.js` — now displays groups (name, member count, generic group icon) alongside direct chats
- `frontend/src/components/MessageBubble.js` — shows the sender's name above their bubble in group chats, so it's clear who said what
- `frontend/src/pages/messages.js` — "+ Group" button, group-aware header with a "Group info" toggle, handles being removed from a group while it's open
- `frontend/src/pages/dashboard.js` — the Groups stat card now shows a real count

**How permissions work — the exact rules from your requirements:**
- **Create group chats** — anyone can create one; the creator automatically becomes that group's admin.
- **Add users / Remove users / Rename / Manage members / Assign admin privileges** — restricted to that group's `group_admin`s, enforced on the backend (`requireGroupAdmin` check in the controller) regardless of what the frontend shows or hides.
- **A group can never end up with zero admins** — trying to demote or remove the last admin is blocked with a clear error, so a group can't accidentally become unmanageable.
- Any member can **leave** a group themselves at any time — that's not an admin-gated action.
- The example from your spec (you as main admin + User 1 + User 2) works exactly like this: create the group, you're admin by default, add/remove/promote from there.

**Real-time behavior specific to groups:**
- Adding someone to a group immediately pulls their already-open browser tab into the conversation — they don't need to refresh or reconnect to start receiving messages.
- Removing someone (or them leaving) immediately kicks their tab out of the room; if they had that group open, it closes with a clear notice, and disappears from their sidebar.
- Renames and role changes broadcast to everyone in the group instantly.

**Testing it (three accounts make this easiest):**
1. From `/messages`, click "+ Group", name it, add two other users, create it — confirm all three see it appear on their end without refreshing.
2. As the creator, open "Group info", promote one member to admin, then log in as that member and confirm they can now also add/remove members and rename the group.
3. Remove a member (not yourself) — confirm the group disappears from their sidebar in real time, and if they had it open, it closes automatically.
4. Try to demote/remove the last remaining admin — confirm it's blocked with a clear message.

## Phase 10: File Sharing

**New backend files:**
- `src/config/uploads.js` — the whitelist of allowed file types and per-category size limits (images 10MB, videos 50MB, documents 20MB by default — all configurable via `.env`)
- `src/middleware/upload.middleware.js` — handles the actual multipart upload (via `multer`), generates a random on-disk filename, wraps errors as clean 400s
- `src/models/file.model.js`
- `src/controllers/file.controller.js` — `uploadFile` (creates the message + file record together) and `downloadFile` (authenticated streaming)
- `src/routes/file.routes.js` — `GET /api/files/:fileId/download`

**New frontend files:**
- `src/components/FileMessage.js` — renders a shared file inside a chat bubble: inline preview for images, a download card (icon, name, size) for everything else

**Small edits:**
- `backend/package.json` — added `multer`
- `backend/src/models/message.model.js` — message history now joins in file metadata, so file bubbles render correctly when a conversation is reopened, not just live
- `backend/src/models/conversation.model.js` — sidebar previews now know the last message's type, so file shares show "📎 filename" instead of blank
- `backend/src/routes/conversation.routes.js` — added `POST /:conversationId/files`
- `backend/.gitignore` / `.env.example` — added `backend/uploads/` (never committed) and the size-limit env vars
- `frontend/src/components/MessageInput.js` — added the paperclip attach button
- `frontend/src/components/MessageBubble.js` / `ConversationListItem.js` — render file attachments and file previews
- `frontend/src/pages/messages.js` — upload handling (plain `fetch` with `FormData`, not JSON — file uploads don't go over the WebSocket)

**Where uploaded files actually live (important before you deploy):**
Right now, files are saved to `backend/uploads/` on local disk — fine for development, but **Railway/Render's filesystem is not persistent** across deploys/restarts, so this must be swapped for real cloud storage (Amazon S3, Cloudinary, etc.) before Phase 16. When that happens, only three things change: `upload.middleware.js`'s storage destination, `file.controller.js`'s download function (redirect to the cloud URL instead of streaming from disk), and `files.storage_url` starts holding a cloud key instead of a local filename. The database schema, the API endpoints, and the entire frontend stay exactly as they are — this was designed into the `files` table back in Phase 2 specifically so this swap is small.

**Security, matching your requirements exactly:**
- **File-type whitelist, not blacklist** — only specific image/video/document MIME types are accepted at all; anything else (executables, scripts, archives) is rejected outright, regardless of what extension it's given.
- **Size limits per category**, enforced twice: multer rejects anything absurdly large immediately, then the controller double-checks against the specific image/video/document limit and deletes the file if it's over.
- **Random filenames on disk** — the original filename is only ever used for display; nothing about the stored file path is guessable or based on user input, which also rules out path-traversal tricks.
- **Access control on download** — every file download re-checks that the requester is a participant of the conversation the file was shared in, exactly like every other piece of chat data. Files are never served from a public static folder.

**Testing it:**
1. `cd backend && npm install` (multer).
2. Open a conversation, click the paperclip, and try: a normal photo (should preview inline), a PDF (should show a download card), and something disallowed like a `.exe` or `.zip` (should be rejected with a clear error).
3. Try a file just over 10MB claiming to be an image — confirm it's rejected with the size-limit message.
4. Reload the page — confirm the shared files still render correctly from history, not just live.
5. Log in as someone **not** in that conversation and try hitting the file's download URL directly — confirm you get a 403, not the file.

## Phase 11: Admin Dashboard

**New migration:**
- `backend/src/db/migrations/002_admin.sql` — adds `conversations.deleted_at` (soft-delete) and a `system_settings` key/value table, seeded with `registration_enabled` and `maintenance_mode`. Run `npm run migrate` in `backend/` to apply it — it's additive, your existing data is untouched.

**New backend files:**
- `src/models/settings.model.js`, `src/models/activityLog.model.js`
- `src/controllers/admin.controller.js` — stats, user management, conversation/file moderation, activity log, settings
- `src/routes/admin.routes.js` — every route behind `requireAuth` **and** `requireAdmin`

**New frontend files:**
- `src/pages/admin.js` — the panel itself, tabbed
- `src/components/admin/AdminOverview.js`, `AdminUsers.js`, `AdminConversations.js`, `AdminFiles.js`, `AdminActivityLog.js`, `AdminSettings.js`
- `src/components/Pagination.js`, `src/components/Switch.js`

**Small edits:**
- `user.model.js` / `conversation.model.js` / `file.model.js` — added admin-scoped list/search/delete functions alongside the existing user-facing ones
- `file.controller.js` — admins can now download any file (for moderation), bypassing the normal "must be a conversation participant" rule
- `auth.controller.js` — registration is blocked when `registration_enabled` is off; non-admin logins are blocked when `maintenance_mode` is on; **the very first account ever registered on a fresh install automatically becomes admin**, so there's a way into the panel without touching the database directly

**What's in the panel, matching your requirements one-to-one:**
- **Users** — search, see role/status/last login, promote or demote admin status, suspend or reactivate accounts. The system refuses to let the last active admin demote or suspend themselves into a lockout.
- **Conversations** — every direct and group conversation on the system, with member/message counts, deletable.
- **Files** — every file ever shared, who uploaded it, size, with a direct admin-only view/download and delete.
- **Activity log** — a live audit trail: registrations, logins (including failed attempts), password resets, file shares, and every admin action (who changed what, when, from what IP).
- **System settings** — two real, working toggles: turn new registrations off, or put the site in maintenance mode (only admins can still log in while it's on).
- **Backend-enforced, not just hidden in the UI** — this is the part your original spec called out specifically: `requireAdmin` checks `req.user.role` from the database record on every single admin route. A regular user directly calling an admin API endpoint gets a `403`, full stop — there is no client-side-only gate here.

**Testing it:**
1. `cd backend && npm run migrate` to apply the new migration.
2. If you don't have an account yet, register one — it becomes admin automatically. If you already have accounts, promote one manually via a direct database update (`UPDATE users SET role='admin' WHERE email='you@example.com'`) since this is a one-time bootstrap.
3. Log in and open the "Admin panel" link in the navbar user menu (added back in Phase 6, now finally pointing somewhere real).
4. Try suspending a test account, then confirm that account can no longer log in.
5. Turn off "Allow new registrations" and confirm the sign-up form now shows a clear error.
6. Turn on maintenance mode from a second admin account, confirm a regular user is blocked from logging in, then turn it back off.

## Phase 12: Security Hardening

Most of your original security checklist was already satisfied as a side effect of how earlier phases were built (bcrypt hashing since Phase 3, parameterized queries everywhere since Phase 2, rate limiting since Phase 3, access control since Phase 4, audit logging since Phase 3). This phase closes the specific gaps that were still open — most importantly, **CSRF protection**, which hadn't been added yet.

**New backend files:**
- `src/middleware/csrf.middleware.js` — CSRF protection using the double-submit cookie pattern

**New scripts:**
- `backend/scripts/backup-db.sh` — one-command database backup using `pg_dump`

**Small edits:**
- `backend/src/config/env.js` — now fails fast (throws on startup) in production if `DATABASE_URL`, `JWT_SECRET`, or `SESSION_SECRET` are missing, instead of silently running with an undefined secret
- `backend/src/middleware/rateLimiters.js` — added a general-purpose limiter (300 req/15min per IP) covering all API traffic, layered underneath the tighter auth-specific ones from Phase 3–4
- `backend/src/server.js` — wired in CSRF protection and the general rate limiter; CORS now explicitly allows the CSRF header through preflight
- `backend/src/controllers/conversation.controller.js` — added a 100-character cap on group names (defense-in-depth; the database column already had a limit, but now the API rejects it with a clear message instead of a truncation surprise)
- `frontend/src/lib/api.js` — every mutating request now automatically attaches the CSRF token
- `frontend/src/pages/messages.js` — the file upload request (which bypasses the shared `apiRequest` helper, since it sends `FormData`) now attaches the CSRF token too
- `frontend/next.config.js` — added baseline security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`)
- `.gitignore` — added `backend/backups/`

**How CSRF protection works:**
Every visitor gets a small, non-secret token in a cookie. Because it's not `httpOnly`, the frontend's own JavaScript can read it — and does, attaching it as an `X-CSRF-Token` header on every POST/PATCH/PUT/DELETE request. The backend checks that the header matches the cookie before allowing the request through. A malicious site can trick a browser into *sending* your cookies to Swiftcore automatically, but it has no way to *read* the cookie's value to also forge a matching header — so a forged cross-site request fails this check even though your session cookie rode along with it.

**Full security checklist — where each requirement actually lives:**

| Requirement | Where it's implemented |
|---|---|
| Secure password hashing | bcrypt, 12 salt rounds — Phase 3 |
| HTTPS | Enforced automatically by Vercel/Railway/Render's TLS termination once deployed (Phase 16) — nothing to add at the app level |
| Secure authentication sessions | httpOnly, sameSite cookies + JWT — Phase 4/5 |
| **CSRF protection** | Double-submit cookie — **Phase 12** |
| SQL injection protection | Every query is parameterized (`$1`, `$2`...) — every phase since Phase 2, never string-concatenated |
| XSS protection | React escapes all rendered content by default; no `dangerouslySetInnerHTML` anywhere in the app |
| Secure cookies | httpOnly + secure-in-production + sameSite — Phase 4/5 |
| Login rate limiting | Per-account lockout + per-IP limiter — Phase 4, broadened in **Phase 12** |
| File-upload validation | Type whitelist + per-category size limits — Phase 10 |
| Access-control checks | `requireAuth` + per-resource participant checks on every route — Phase 4 onward |
| Admin authorization | `requireAdmin`, checked from the database role, never the client — Phase 11 |
| Secure environment variables | `.env` gitignored from day one; **Phase 12** adds fail-fast validation so a missing secret can't go unnoticed |
| Database security | Parameterized queries; SSL enabled on the DB connection in production (Phase 1's `config/db.js`) |
| Activity/audit logging | `activity_logs` table, written to on every sensitive action — Phase 3 onward |
| Regular database backups | `scripts/backup-db.sh` — **Phase 12**; see below |

**About backups:** run `./scripts/backup-db.sh` from `backend/` any time to produce a timestamped `pg_dump` file in `backend/backups/`. For production, don't rely on remembering to run this manually — schedule it (a cron job, or GitHub Actions on a schedule) once deployed, or check whether your hosting provider (Railway/Render both offer this on paid tiers) provides automated daily backups and enable that instead.

**Testing it:**
1. Log in normally through the UI — everything should work exactly as before; the CSRF token exchange happens automatically and invisibly.
2. To see the protection actually working, try sending a mutating request (e.g., logout) with `curl` or Postman using your session cookie but *without* an `X-CSRF-Token` header — it should be rejected with a 403.
3. From `backend/`, run `./scripts/backup-db.sh` and confirm a `.dump` file appears in `backend/backups/`.
4. Temporarily rename `JWT_SECRET` in your `.env` to something blank, restart with `NODE_ENV=production`, and confirm the server refuses to start instead of running with a broken secret.

## Phase 13: Progressive Web App

**New files:**
- `frontend/public/manifest.json` — app name, colors, icons, and `display: standalone` (removes the browser chrome when installed, so it looks like a real app)
- `frontend/public/icons/` — placeholder app icons in every size iOS/Android/Windows expect (72px through 512px, plus a maskable 512px for Android's adaptive icon shapes), plus `favicon.png` and `apple-touch-icon.png` at the public root
- `frontend/public/sw.js` — the service worker: caches the static app shell for offline/installed use, but **never** caches `/api/` or `/socket.io/` traffic, so installed users always see live chat data, never stale cached messages
- `frontend/src/pages/offline.js` — shown when there's no network and nothing cached to fall back to
- `frontend/src/pages/_document.js` — links the manifest and adds the meta tags iOS Safari and Windows need (Safari doesn't fully read `manifest.json`, so `apple-mobile-web-app-*` tags fill the gap)
- `frontend/src/components/InstallPrompt.js` — a custom "Install Swiftcore Solutions" banner. On Chrome/Edge/Android it triggers the real native install prompt; on iOS Safari (which has no install API at all) it shows the manual "tap Share → Add to Home Screen" instructions instead, since that's the only way iOS supports this

**Small edits:**
- `frontend/src/pages/_app.js` — registers the service worker once on load, and mounts `InstallPrompt` globally

**About the icons:** these are placeholders (a blue square with an "S") generated the same way as the navbar's fallback logo, so the app doesn't look unfinished before your real logo is ready. Once you drop `logo.png`/`logo.svg` into `frontend/public/` (from Phase 6), regenerate the files in `frontend/public/icons/` from that same source — the manifest and every meta tag already point at these exact filenames, so nothing else needs to change.

**Why the service worker is deliberately limited:** a chat app is the worst possible candidate for aggressive caching — nobody wants to open Messages and see a message from an hour ago because the app served it from cache instead of asking the server. So `sw.js` only ever caches the shell (the HTML/CSS/JS that makes the app *look* like the app) and explicitly skips anything hitting `/api/` or the WebSocket connection. Page navigations still try the network first every time; the cache is purely a fallback for when there's no connection at all.

**Testing it:**
1. Run a production build rather than `next dev` for the most reliable install behavior: `npm run build && npm start` in `frontend/`.
2. **On desktop Chrome/Edge:** visit the site — you should see the custom "Install Swiftcore Solutions" banner at the bottom of the screen (or the browser's own install icon in the address bar). Click it, confirm the app opens in its own window without browser tabs/address bar.
3. **On Android Chrome:** same banner should appear; installing adds it to the home screen and app drawer like a native app.
4. **On iOS Safari:** you'll see the banner with manual instructions, since iOS doesn't support automatic install prompts — tap Share → "Add to Home Screen" and confirm it appears with the Swiftcore icon.
5. Turn off your network (airplane mode, or dev tools' offline throttle) and reload — you should land on the offline page, not a browser error.

## Phase 14: Testing

Unlike every phase before it, this one didn't add features — it verified the ones already built actually work, using a real PostgreSQL database and a real running server, not just a read-through of the code.

**New file:**
- `TESTING.md` — the full test report: what was run, what passed, one real bug that was found and fixed, and a manual QA checklist for the handful of things (live two-browser real-time behavior, actual mobile devices) that need a person and a browser rather than an HTTP client.

**Bug found and fixed:**
A leftover duplicate `require('express-rate-limit')` from the Phase 12 edit to `rateLimiters.js` would have crashed the backend on startup. Caught by running `node --check` across every backend file, fixed, and re-verified.

**What was actually verified, end to end, with live requests:**
- Registration, login, first-user-becomes-admin, duplicate-email rejection
- **CSRF protection actually rejects unauthenticated-header requests** — not just present in code, confirmed working
- **Cross-user access control** — a third user who isn't part of a conversation gets a real 403 trying to read its messages, not just "the code looks like it should do that"
- File upload validation — a disguised `.exe` was rejected, a real PDF was accepted and correctly linked to its message
- Every `/api/admin/*` route rejects non-admins with 403; settings toggles (registration on/off) take effect immediately and are reflected in the activity log
- A full production frontend build (`npm run build`) compiles clean across all 11 pages, and every PWA asset (manifest, service worker, icons) serves correctly

**What still needs a manual pass (see `TESTING.md` for the full checklist):** real-time message delivery between two live browsers, typing indicators, group updates appearing instantly, image previews rendering, and the PWA install flow on actual devices — these need a person clicking, which isn't something achievable from a command line. The two-browser setup described back in Phases 8 and 9 covers most of this in about ten minutes.

## Phase 15: GitHub Setup

**New file:**
- `.github/workflows/ci.yml` — GitHub Actions: on every push and pull request, it spins up a real Postgres database, installs backend dependencies, syntax-checks every file, runs your migrations, boots the server and hits `/api/health`, then separately installs and production-builds the frontend. If any of that fails, GitHub shows a red ✗ on the commit instead of a broken change quietly landing on `main`.

**What I already did for you:** the project folder in this download is a fully initialized git repository — `git init`, a `.gitignore` that excludes `node_modules`, `.env`, `uploads/`, `backups/`, and `.next/`, and one clean initial commit with everything from Phases 1–15. I checked the working tree before committing to confirm no real `.env` files or secrets were ever staged — only the safe `.env.example` templates.

### Pushing it to GitHub — step by step

1. Unzip the download and open the `swiftcore-solutions` folder in VS Code (if you haven't already).
2. Go to **[github.com/new](https://github.com/new)** and create a new **empty** repository — name it `swiftcore-solutions` (or whatever you'd like), and importantly **do not** check "Add a README" or "Add .gitignore," since your local repo already has both. Choose private or public, your call.
3. GitHub will show you a repo URL like `https://github.com/your-username/swiftcore-solutions.git`. Copy it.
4. In VS Code's terminal, from inside the `swiftcore-solutions` folder:
   ```bash
   git remote add origin https://github.com/your-username/swiftcore-solutions.git
   git push -u origin main
   ```
   You'll be prompted to sign in to GitHub the first time — VS Code will walk you through it, or use a personal access token if asked for a password.
5. Refresh the GitHub page — your code, commit message, and all 15 phases of history should be there. Check the **Actions** tab; you should see the CI workflow running automatically on this first push.

From here on, your normal workflow is:
```bash
git add -A
git commit -m "describe what changed"
git push
```
Every push re-runs the same checks automatically.

## Running locally in VS Code

### Backend
```bash
cd backend
npm install
cp .env.example .env   # fill in your own values
npm run dev
```
Runs on `http://localhost:5000` by default.

### Frontend
```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```
Runs on `http://localhost:3000` by default.

## Logo

Drop your Swiftcore Solutions logo file into `frontend/public/` (e.g. `logo.png` or `logo.svg`) and reference it in the frontend — I'll wire this into the header/branding when we build the GUI shell in Phase 6.

## Next step

Phase 2: Database setup — designing the PostgreSQL schema (users, sessions, conversations, messages, groups, files, notifications, activity logs) and wiring up the backend's DB connection.
