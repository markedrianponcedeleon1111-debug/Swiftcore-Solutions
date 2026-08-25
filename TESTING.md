# Phase 14 — Testing Report

This phase ran the system end-to-end against a **real PostgreSQL database and a real running backend**, not just a code review. One real bug was found and fixed. Everything below was actually executed, not assumed.

## 1. Static checks

- Every backend `.js` file passed `node --check` (catches syntax errors). **Found and fixed:** a duplicate `require('express-rate-limit')` declaration in `rateLimiters.js` left over from the Phase 12 edit — the server would have crashed on boot. Fixed; re-verified clean.
- `npm run build` in `frontend/` completes successfully — all 11 pages compile and prerender with no type or lint errors.

## 2. Database

- Both migrations (`001_init.sql`, `002_admin.sql`) applied cleanly against a fresh PostgreSQL 16 database with no errors.
- `npm run migrate` re-run against the same database correctly skipped already-applied migrations (idempotency check passed).

## 3. Backend — live API testing

With the real server running against the real database, the following were verified with actual HTTP requests (not mocked):

**Auth**
- Register → creates account, returns 201 ✅
- First-ever account on a fresh database automatically got `role: admin` ✅
- Duplicate email registration correctly rejected with 409 ✅
- **CSRF: request without `X-CSRF-Token` header correctly rejected with 403** ✅
- Login with correct credentials → 200, session cookie set ✅
- `GET /auth/me` with a valid session → returns the correct user ✅
- Forgot-password → generates a real single-use token, logged via the dev mailer ✅

**Messaging & authorization**
- User A starts a conversation with User B → both see it in their conversation list ✅
- **A third, uninvolved user attempting to read that conversation's messages was correctly rejected with 403** — confirms participant-only access control actually works, not just exists in code ✅
- Group creation with multiple members works ✅

**File sharing**
- Uploading a disallowed file type (renamed `.exe`, `application/x-msdownload`) was **correctly rejected with 400** ✅
- Uploading a valid PDF succeeded, returned proper metadata, and the message+file record were correctly linked ✅

**Admin panel**
- Regular users correctly receive 403 on every `/api/admin/*` route ✅
- Admin successfully listed users, viewed the activity log ✅
- Turning off "Allow new registrations" → subsequent registration attempt correctly blocked with a clear error; turning it back on immediately restored registration ✅
- Every admin action (settings changes, etc.) appeared correctly in the activity log with the right actor and metadata ✅

## 4. Frontend — build & serve

- Production build (`npm run build && npm start`) served all pages with HTTP 200: homepage, login, dashboard, messages, admin.
- PWA assets all served correctly: `manifest.json`, `sw.js`, and app icons all returned 200.

## 5. What wasn't (and can't be) tested here

Some things genuinely require a browser with two live windows and a person clicking — a text-only environment can drive HTTP requests but not a real Socket.io client, drag targets, or visual rendering. These need a manual pass before you consider the system launch-ready:

- [ ] Real-time delivery: send a message in one browser, confirm it appears instantly in another without refreshing
- [ ] Typing indicator and online/offline dot updating live
- [ ] Group membership changes (add/remove/promote) reflecting instantly on the affected user's screen
- [ ] Image previews rendering inline in the chat (vs. just the API returning the file correctly, which was verified)
- [ ] Responsive layout on an actual phone screen, not just narrow-viewport CSS review
- [ ] PWA install flow on real Chrome/Android/iOS devices
- [ ] "Remember this device" surviving an actual full browser close/reopen
- [ ] Browser password manager (Google Password Manager) offering to save/fill credentials

Use the two-browser (or one normal + one incognito) setup described in the Phase 8 and 9 sections of the README to run through these manually — that combination covers most of the list above in about ten minutes.

## Bugs found and fixed this phase

| Bug | Cause | Fix |
|---|---|---|
| Backend would crash on startup | Duplicate `require('express-rate-limit')` in `rateLimiters.js` (Phase 12 edit) | Removed the duplicate; verified with `node --check` across every file |
