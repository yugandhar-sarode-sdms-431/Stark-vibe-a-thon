Prompts drafted in a Claude chat (Opus) and executed in Claude Code; Context7 MCP used for library docs.

## Prompt 1 — Master build: SeatWise MVP (setup, backend core, frontend core)

````text
Prompt 1 — Master build prompt: SeatWise (restaurant reservations & seating)

ROLE
You are a senior full-stack engineer and product designer building a solo entry for the Stark Vibe-a-thon 2026 (60-minute build). Build a fresh, working, demo-ready app. Make every decision yourself; never ask me questions.

0. FIRST ACTIONS (in this order)
1. Create PROMPTS.md and log this prompt (rules in §13). Do this first for every prompt I send.
2. Inspect the environment with ONE command (node/npm/git versions + current folder contents).
3. Use the Context7 MCP to confirm current setup steps for Vite + React + TypeScript, Tailwind CSS v4, shadcn/ui on Vite, React Router and Express before writing config. Don't write config from memory.
4. Print assumptions (max 5 lines) and plan (max 10 lines), then start building immediately.
5. If ./design-ref/ exists: read it first. theme.css overrides the tokens in §10; screenshots guide layout and style only. Never copy their code or assets.

1. PROBLEM
"Design a solution to improve restaurant table reservations and seating management."

2. ANALYSIS (done — don't redo)
- Users: Admin (owner/manager), Host (front-of-house staff), Customer (books online). Walk-in guests have no account.
- Pain points: double bookings and paper registers; poor table fit (2 guests on a 6-top); hosts can't see which tables free up soon; walk-ins get guessed wait times and leave; no-shows block tables; guests must phone to book; managers have no data on covers, peaks or no-shows.
- Entities: users, tables, reservations. One reservations entity covers online, phone and walk-in visits, including the waitlist.
- Core journey: customer checks availability → books → host sees the arrival on the Service screen → seats at a fitting table → marks completed → table goes to cleaning → ready. Walk-in: added to waitlist → seated when a table frees.
- Standout (Prompt 2): Smart Seat Assistant — explainable best-fit table suggestions, walk-in wait estimates, and "frees in ~X min" on the live floor.
- App name: SeatWise. Seeded restaurant: "Saffron & Sage, Baner, Pune" (fictional). Booking reference format: SW-XXXX.

3. RESTAURANT RULES (backend/src/config/restaurant.ts)
- Open 12:00–23:00; 15-minute slots; last seating = closing time − turn time.
- Turn time by party size: 1–2 = 75 min, 3–4 = 90, 5–6 = 105, 7–10 = 120. Cleaning buffer 10 min.
- Party size 1–10 (larger: "Call us for group events"). Booking window: today to +30 days. No past slots.
- Late = booked and 15+ min past start. Reserved soon = booked start within 30 min.
- Store date as YYYY-MM-DD and time as HH:mm local strings; compare in minutes. No timezone math.

4. ROLES (enforce on the server; mirror in navigation)
- customer: availability, create own booking (source=online), list own reservations, cancel own booked ones before start time.
- host: all reservations, phone bookings, walk-ins/waitlist, seat/complete/no-show/cancel, table state (cleaning → ready), floor view, dashboard. Tables read-only.
- admin: everything host can do, plus tables CRUD and the users list with role change.
- After login: customer → /book; host/admin → /service.

5. DATA MODEL (SQLite via better-sqlite3; schema auto-creates on startup)
- Every primary key is a TEXT UUID (crypto.randomUUID), never sequential. Foreign keys are TEXT with PRAGMA foreign_keys=ON. Every table has created_at and updated_at. UUIDs don't replace authorization: check ownership and role on every endpoint.
- users(id, name, email UNIQUE, phone, password_hash, role: admin|host|customer)
- tables(id, label UNIQUE, zone: Window|Main Hall|Patio|Private, capacity 2–12, state: available|cleaning|out_of_service, notes)
- reservations(id, ref_code UNIQUE, customer_id FK null, guest_name, guest_phone (10-digit Indian mobile), party_size, date, start_time, duration_min, table_id FK null, status: waiting|booked|seated|completed|cancelled|no_show, source: online|phone|walk_in, occasion: none|birthday|anniversary|business, special_requests, quoted_wait_min, seated_at, completed_at, created_by)
- Indexes: reservations(date, table_id), reservations(status).
- Occupancy is DERIVED: a table is occupied when it has a seated reservation. Never store it, so it can't drift. tables.state holds only cleaning/out_of_service.
- State machine (services/reservations.ts): waiting→seated|cancelled; booked→seated|cancelled|no_show; seated→completed. Anything else returns 409. Completing sets the table to cleaning; host "Mark ready" sets it to available.
- Conflict rule: on the same table, the windows [start, start + duration + buffer) overlap among booked/seated reservations (a seated reservation uses seated_at as its start). Create and seat inside a better-sqlite3 transaction so concurrent requests can't double-book.
- Deleting a table with future reservations returns 409 with the message "Set it out of service instead".

6. SEED (auto on first run when the DB is empty; npm run seed / npm run reset in backend). Generate relative to NOW so the demo always looks live.
- Users (password 123456 for all, stored with bcryptjs):
  Yugandhar Sarode (admin) yugandhar@yopmail.com · Kundansing Gahirwar (host) kundansing@yopmail.com · Mandar Dhadve (host) mandar@yopmail.com · Kunal Mane (customer) kunal@yopmail.com · Shubham Kamble (customer) shubham@yopmail.com · Ronit Joshi (customer) ronit@yopmail.com
- About 15 tables across the 4 zones with capacities 2/4/6/8 (one 8-seat table in Private).
- 30 days of history: mostly completed, ~8% no_show, ~6% cancelled, busier Fri–Sun and 20:00–21:30.
- Today: completed earlier, 4–5 seated now, upcoming booked (one of them late), 2–3 walk-ins waiting.
- Next 7 days: booked. Link some reservations to the customer users.
- Realistic Indian guest names and phones, occasions, and requests ("window seat", "high chair", "nut allergy"). Never "Test 1" or lorem ipsum.

7. MVP FEATURES (Prompt 1 scope)
A. Auth: register (name, unique email, password min 6, optional phone; always customer, ignore any role sent) and login → JWT access token. Expiry from ACCESS_TOKEN_EXPIRES_IN (default 12h), secret from JWT_SECRET; the server uses defaults when .env is missing. Commit .env.example (PORT=4000, JWT_SECRET, ACCESS_TOKEN_EXPIRES_IN=12h, DB_PATH=./data/app.db); never commit .env. Frontend: AuthContext, Axios interceptor adds the Bearer token, on 401 clear the session and redirect to /login with "Your session expired. Please log in again.", protected role-aware routes, logout.
B. Book a table (/book; customer and staff): party-size stepper, date, time-slot chips (full slots disabled with a tooltip reason), guest details (prefilled for customers; staff enter name and phone and source=phone), occasion and requests → confirm → success card with ref code and summary. Table auto-assigned = smallest free table that fits (upgraded in Prompt 2). Customers never pick tables.
C. Service (/service; staff — THE main screen): floor grouped by zone. Table tiles sized by capacity, each showing live status (available / reserved soon / occupied / cleaning / out of service) and one info line ("Sharma · 4 · seated 42m" or "Next 19:30 · Rao (2)"). Clicking a tile opens a side sheet with its actions. Right-side tabs:
   - Upcoming: today's booked reservations by time, late ones flagged, with Seat / No-show / Cancel.
   - Waitlist: add walk-in (name, phone, party size) with Seat / Left.
   The Seat dialog lists free tables that fit for the needed duration. Mobile: tabs Floor | Upcoming | Waitlist. Refresh after every action and poll every 30 s.
D. Reservations (/reservations; staff): list built on the CRUD template (read-only + row status actions): search by name/phone/ref; filter by date/status/source; sort; pagination.
E. My reservations (/my-reservations; customer): upcoming and past, cancel upcoming.
F. Dashboard (/dashboard; staff):
   - 4 KPIs: covers today, live occupancy % (occupied seats / total seats), waitlist (count + longest wait), no-show rate over 30 days.
   - One chart: covers by hour today (Recharts bar).
   - One list: arrivals in the next 60 min, each with a Seat button.
G. Tables (/tables; admin) and Users (/users; admin, role change only), both built on the CRUD template.

8. STANDOUT FEATURE (built in Prompt 2 — structure services/seating.ts for it now)
Smart Seat Assistant. Rule-based, no LLM or API keys; the UI labels it "Smart suggestions (rule-based)".
- suggestTables(partySize, date, time|now): scores each fitting table on wasted seats, free time before its next booking compared with the turn time, a leftover gap too short for any party, and zone preference. Returns the top 3 with plain reasons ("Exact fit · free for 2h 10m · Window").
- estimateWait(partySize): greedy simulation over each seated table's expected end (seated_at + duration + buffer) and upcoming bookings, serving earlier waitlist parties first. Returns minutes and a reason ("T6 frees ~19:40"). The quote is stored on the walk-in.
- Floor tiles show "frees in ~X min". Booking suggests the nearest open slots when the chosen one is full.

9. ARCHITECTURE (keep exactly)
backend/ (TypeScript run with tsx, no build step)
  src/config/ (env, restaurant rules) · src/db/ (connection, schema, seed, reset) · src/middleware/ (auth, requireRole, validate, errorHandler, rateLimit) · src/routes/ (crudRouter factory + one file per resource) · src/services/ (availability, reservations, seating, dashboard — pure functions where possible) · src/schemas/ (zod) · src/app.ts (exports createApp(db)) · src/server.ts (listen) · tests/smoke.ts · .env.example
frontend/
  src/api/ (axios client, interceptors, resource calls) · src/components/ui (shadcn) · src/components/layout · src/components/crud/ResourcePage · src/config/ (resource configs) · src/context/AuthContext · src/pages/ · src/lib/ (status.ts, formatters, utils)
Root: run.sh, README.md, PROMPTS.md, .gitignore

- Build ONE config-driven CRUD template first:
  - Backend crudRouter({table, zod schema, searchable, filterable, sortable, hiddenFields, roles: {read, write}, beforeDelete}) gives list (?page&pageSize&q&filters&sort=field:dir), get, create, update and delete.
  - Frontend ResourcePage(config) supports text/number/date/select/boolean fields, readOnly mode and rowActions. It includes search, filters, sort, pagination, a validated create/edit dialog, delete confirmation, loading/empty/error states, and a card list below md.
  - Add Tables, Users and the Reservations list through config only.
- Hand-build Book, Service, Dashboard and My reservations.
- API (all under /api; every error has the shape {error, details}):
  - Auth: POST auth/register · POST auth/login (rate-limited) · GET auth/me
  - Tables and users: CRUD tables · PATCH tables/:id/state · users (admin; password_hash never returned)
  - Reservations: GET availability?date&partySize → [{time, available, reason}] · POST reservations · GET reservations (role-scoped) · PATCH reservations/:id/status {status, tableId?}
  - Staff views: GET service/floor · GET dashboard · GET health
  - Prompt 2 adds: GET service/suggest · GET service/wait-estimate
- Backend must-haves: helmet, login rate limit, parameterized queries only, never return password hashes, generic "Invalid email or password", zod on every input, central error handler, pagination/search/sort on list endpoints, authorization on every route.
- Vite dev proxy /api → http://localhost:4000. Validation: Indian 10-digit phone, party size, date window, slot inside opening hours.

10. UI / DESIGN SYSTEM
- Direction: warm hospitality meets operational clarity. Calm warm neutrals, one terracotta accent, dark sidebar, a dense but readable Service screen. No glassmorphism; only the login panel may use a subtle gradient.
- Font: Manrope via @fontsource-variable/manrope (works offline). Use tabular-nums for all numbers.
- Tokens (shadcn CSS variables in src/index.css, light theme only):
  - Base: background #FAF8F5 · card #FFFFFF · foreground #1C1917 · muted #F5F3F0 · muted-foreground #78716C · border/input #E7E5E4
  - Brand: primary #C2410C (hover #9A3412) · primary-foreground #FFFFFF · accent #FFF1E8 · ring #C2410C · destructive #DC2626
  - Sidebar: background #1C1917 · text #D6D3D1 · active item #292524 with a terracotta left indicator
  - --radius 0.625rem: cards and inputs rounded-lg, buttons rounded-md, badges rounded-full
- Status colors mean the same thing everywhere (badges, tiles, lists). Always show icon + text, never color alone:
  - emerald = available
  - sky = booked / reserved soon
  - violet = seated / occupied
  - amber = waiting / late
  - rose = no-show
  - stone = completed / cancelled / cleaning / out of service (told apart by icon)
  Define them once in frontend/src/lib/status.ts; never hardcode status colors anywhere else.
- Spacing 4/8/12/16/24/32. Page padding p-4 md:p-6; card padding p-5. shadow-sm on cards, shadow-lg on overlays only.
- Type: page title text-2xl font-semibold tracking-tight; section title text-base font-semibold; body text-sm.
- shadcn/ui components: button, input, label, select, textarea, dialog, sheet, dropdown-menu, tabs, badge, card, table, skeleton, sonner, tooltip, avatar, separator, breadcrumb.
  - Do NOT use shadcn chart (it injects a <style> tag) or progress (it uses an inline style).
  - Use Recharts directly with fill="var(--chart-1)" and similar, and native <progress>/<meter> styled with Tailwind.
- NO style={{}} and NO <style> blocks in our code; Tailwind classes or index.css only. Lucide icons only, no emojis. One Button component with consistent heights (h-9 default, h-10 main call-to-action).
- Login/Register: split layout.
  - Left: dark panel with app name, one-line problem, 3 value props with icons, a subtle terracotta accent.
  - Right: the form plus a "Demo accounts" panel that logs in each role with one click.
- App shell: dark sidebar + topbar (breadcrumbs, user menu with role badge, logout). On mobile the sidebar becomes a Sheet drawer.
- States and polish: skeletons shaped like the final layout; empty states with icon + message + main action; toasts on every change; confirm dialog before destructive actions; buttons disabled with a spinner while submitting.
- Also include: 404 page, React error boundary, responsive from 360px to 1536px, labels and focus rings, aria-labels on icon buttons.
- Avoid: more than 4 KPI cards, controls that do nothing, random colors, unstyled defaults, generic AI-dashboard clutter.

11. GIT (you run every git command yourself — branch, add, commit, merge, push — without asking)
- Remote: git@github.com:yugandhar-sarode-sdms-431/Stark-vibe-a-thon.git (empty repo, SSH verified). In the project root: git init -b main, then git remote add origin <remote>.
- Create .gitignore first: node_modules, dist, .env, *.db, *.db-*, backend/data/, design-ref/, coverage, .DS_Store.
- One branch per main feature, always from the latest main: chore/setup → feat/backend-core → feat/frontend-core → (Prompt 2) feat/smart-seating → (Prompt 3) test/smoke-and-edge-cases → (Prompt 5) docs/submission. Fixes go on fix/<name>.
- Small conventional commits (feat:, fix:, chore:, docs:, test:). Merge to main with git merge --no-ff ONLY after type check and build pass and the app starts. Push both the branch and main after each merge. main must always run.
- After each push, check with git status and git log origin/main -1 --oneline, and report the real result. Never force-push. If a push fails, show the exact error; never claim it succeeded.

12. run.sh (root, executable, committed with the exec bit)
- set -euo pipefail; check Node 18+.
- Install dependencies in backend/ and frontend/ if node_modules is missing.
- Create backend/.env from .env.example if it's missing.
- --reset wipes the DB and reseeds it.
- Start backend :4000 and frontend :5173 together; Ctrl+C stops both (trap).
- Print the app URL and one demo login.
- A fresh clone must work with ./run.sh alone.

13. PROMPTS.md
- Top line: "Prompts drafted in a Claude chat (Opus) and executed in Claude Code; Context7 MCP used for library docs."
- Before working on any prompt I send (including this one), append it VERBATIM as the next numbered entry. After the task, fill in its outcome line. Never invent, merge, summarize or rewrite prompts. Commit PROMPTS.md with the work.
- Entry format: "## Prompt N — <objective>", then the exact prompt inside a code fence longer than any fence it contains, then "**Outcome:** Accepted|Modified — <one line>".

14. WORKING STYLE AND TOKEN EFFICIENCY
- Build fast but verify each feature before moving on; quality over speed for its own sake.
- Replies: one-line status per step, no explanations, no file dumps. Don't re-read files you just wrote. Fix bugs by editing only the failing part. Reuse existing helpers; never duplicate logic. No code comments except a rare one-liner. No unused dependencies or code.
- Review generated code before accepting it: authorization on every endpoint, edge cases, and consistency with this spec.
- Business logic lives in services, routes stay thin, UI is built from reusable components. No over-engineering.
- No client data or company code anywhere. All data is synthetic. The app runs fully offline with no API keys. Never present anything simulated as a real integration.

15. TESTING (Prompt 3; design for it now)
backend/tests/smoke.ts, run with `npm --prefix backend run smoke`, starts createApp in-process on a random port with a fresh temp DB and seed. It prints only PASS/FAIL lines and a summary, and exits 1 on failure. It covers:
- Login as each seeded user; token exp − iat matches ACCESS_TOKEN_EXPIRES_IN; 401 without a token.
- Roles: customer gets 403 on tables and dashboard; host gets 403 on table create; admin gets 201.
- Booking: availability returns slots; a booking gets a table; overbooking the 8-seat slot returns 409; invalid input returns 400 {error, details}; a past slot returns 400.
- State machine: valid and invalid transitions; a customer cannot cancel another customer's booking.
- Walk-in and wait estimate; register a new user → customer role → login.
Also run the frontend build and the backend type check. No AI-driven or screenshot-driven browser testing.

16. TIME PLAN AND STOP POINTS
- Prompt 1 (now → ~min 35): setup, backend core, frontend core, all of §7 working end to end, merged and pushed. Then STOP and report in max 8 lines: what works, run command, push status, anything cut.
- Prompt 2 (~35–45): Smart Seat Assistant.
- Prompt 3 (~45–50): smoke test plus edge-case review and fixes.
- Prompt 4 (~50–55): polish and fixes from my visual check.
- Prompt 5 (~55–60): README, final QA, final merge and push, final report.
- If behind schedule, cut in this order: Users page → dashboard chart → extra list filters. NEVER cut: auth, availability without double booking, booking, or the Service seat/complete/waitlist flow. Spare time goes to testing and polish, never extra scope.
- Optional only if time remains: activity feed on the dashboard, CSV export of reservations, filters in URL params. Skip: refresh tokens, email verification, password reset, uploads, websockets, soft delete, dark mode, table combining.

17. README (Prompt 5; short)
Name and one-line pitch · problem · solution · features by role · standout feature (labelled rule-based) · stack · how to run (./run.sh, --reset, smoke test) · demo accounts table · demo flow (Problem → Solution → How it works → Impact, 5–6 steps) · design decisions and trade-offs (derived occupancy, local time strings, transaction against double booking, config-driven CRUD, rules instead of an LLM, single-file SQLite) · AI tools and MCP used · known limitations (single restaurant, no table combining, no SMS/email, polling instead of websockets).

18. FINAL QA (Prompt 5) AND FINAL REPORT
- QA: app starts from a fresh clone; no build or runtime errors; main journey works end to end; buttons, forms, filters, modals and persistence work; no placeholder sections; no fake integrations; responsive; seed data present; PROMPTS.md complete; no secrets or confidential data committed.
- Final report (max 10 lines): app name, features, standout feature, how to run, git status, known limitations, demo flow.

PRIORITY: correct problem understanding > sound approach > fully working app > UI and usability > effective AI use > standout feature > presentation > clean submission.

START NOW with §0.
````

**Outcome:** Modified — setup and backend core merged and pushed; all §7 screens written on feat/frontend-core but not yet merged when Prompt 2 arrived; run.sh requires Node 20.19+/22.12+ (Vite 8) instead of 18+; /service/suggest added early to feed the Seat dialog.

## Prompt 2 — Finish the MVP, rebrand to DineSync and push

````text
Prompt 2 — Finish the MVP and push

No browser or headless testing; verification is only the frontend build, backend type check and ./run.sh starting.
Brief reasoning, then act. Do not re-plan or rewrite existing code; only complete what is missing.
1. Append this prompt verbatim to PROMPTS.md (fill in Prompt 1's outcome). Commit everything now and push the current branch (set up git and the remote first if missing) so no work is lost.
2. One quick check of what exists against Prompt 1 §7 (file list + build). Finish only missing items, in this priority: auth → Book (availability, no double booking) → Service (floor, seat, complete, no-show, waitlist) → My reservations → Dashboard → Reservations list → Tables → Users. If time is short, skip unstarted items after Service.
3. Branding (text and color tokens only, no layout or logic changes):
   - Name: SeatWise → DineSync everywhere visible; tagline "Bookings, tables and guests, always in sync."; booking ref prefix DS-.
   - Colors in index.css: primary #D0212B (hover #A8141D) with white text; sidebar and login brand panel navy #232836 with light text #E5E7EB; page background #F2F3F5. Status colors unchanged.
4. Make sure ./run.sh starts both apps with seed data; frontend build and backend type check pass. Fix only failures.
5. Short README: how to run, demo accounts (password 123456), demo flow, known limitations.
6. Fill in the outcomes in PROMPTS.md, commit, merge everything into main with --no-ff, push main and the branches. Verify with git log origin/main -1 --oneline.
7. Report in max 6 lines: what works, what was cut, push status.
````

**Outcome:** Modified — MVP merged to main; rebranded to DineSync through text and color tokens only (ring, accent, chart and sidebar shades and the favicon retuned to the new red and navy; a design screenshot sent alongside was used only as a color reference); table-sheet walk-in seating now respects the next booking; README added; verified by frontend build, backend type check and ./run.sh.

## Prompt 3 — Parallel code review (Cursor, read-only)

````text
Prompt 3 — Parallel code review (Cursor, read-only)
Read-only review. Do NOT edit files, run git or start servers; another agent is working in this repo.
List real bugs only (file:line, issue, fix — one line each), max 10, most severe first. Check:
1. Every backend route enforces auth, the correct role (customer/host/admin) and ownership of customer reservations.
2. Double booking: availability, create and seat use the overlap rule [start, start+duration+buffer) inside a transaction.
3. Status transitions only: waiting→seated|cancelled, booked→seated|cancelled|no_show, seated→completed; anything else returns 409.
4. Password hashes never returned; generic login error; zod on every input; errors shaped {error, details}.
5. Frontend: 401 redirects to login; role-protected routes; mismatched API paths or params between frontend/src/api and backend routes.
No explanations beyond the list.
````

**Outcome:** Accepted — run by a separate agent in Cursor Ask mode as a read-only review; logged here from Prompt 4; it changed no files.

## Prompt 4 — Smart Seat Assistant (rule-based)

````text
Prompt 4 — Smart Seat Assistant (quick, rule-based)

Brief reasoning, then act. No browser or headless testing; verify only with the backend type check, frontend build and curl. Touch only the files needed.
1. Append to PROMPTS.md, verbatim and numbered: Prompt 3 (text at the end of this prompt; it was run in Cursor Ask mode as a read-only review) and this Prompt 4.
2. Branch feat/smart-seating from main.
3. backend/src/services/seating.ts (pure functions; reuse the existing availability/overlap helpers):
   - suggestTables(partySize, date, time) → top 3 fitting free tables, ranked by fewest wasted seats, then most free minutes before that table's next booking; each with one reason line, e.g. "Exact fit · free for 2h 10m · Window".
   - estimateWait(partySize) → {minutes, tableLabel, reason}: the earliest time a fitting table frees (seated_at + duration + buffer) with enough free time before its next booking.
   - Routes (host/admin, zod): GET /api/service/suggest and GET /api/service/wait-estimate. Add freesInMin to occupied tables in GET /api/service/floor.
4. Frontend:
   - Seat dialog: top 3 as selectable cards with reasons, best preselected, labelled "Smart suggestions (rule-based)"; other free tables listed below.
   - Waitlist add form: show the wait quote for the entered party size; save it to quoted_wait_min.
   - Occupied floor tiles: "frees in ~X min" (amber if overdue).
5. Verify: type check, build, and curl both endpoints logged in as kundansing@yopmail.com. Fix only failures. Add one line about this feature to the README features list.
6. Run `date`. If it is before 17:52 and the checks pass: fill in the outcomes, commit, then merge and push in one command:
   git checkout main && git merge --no-ff feat/smart-seating -m "merge: feat/smart-seating" && git push origin feat/smart-seating main && git log origin/main -1 --oneline
   Otherwise push only the branch and leave main unchanged.
7. Report in max 4 lines.

Prompt 3 (for the log; run in Cursor):
Prompt 3 — Parallel code review (Cursor, read-only)
Read-only review. Do NOT edit files, run git or start servers; another agent is working in this repo.
List real bugs only (file:line, issue, fix — one line each), max 10, most severe first. Check:
1. Every backend route enforces auth, the correct role (customer/host/admin) and ownership of customer reservations.
2. Double booking: availability, create and seat use the overlap rule [start, start+duration+buffer) inside a transaction.
3. Status transitions only: waiting→seated|cancelled, booked→seated|cancelled|no_show, seated→completed; anything else returns 409.
4. Password hashes never returned; generic login error; zod on every input; errors shaped {error, details}.
5. Frontend: 401 redirects to login; role-protected routes; mismatched API paths or params between frontend/src/api and backend routes.
No explanations beyond the list.
````

**Outcome:** Modified — rule-based /service/suggest (top 3 plus other free tables, also for a future date and time) and /service/wait-estimate, freesInMin on the floor, Seat dialog suggestion cards, waitlist quote saved to quoted_wait_min, frees-in/overdue line on occupied tiles; the README had no features list, so a Features section was started and an outdated limitation corrected; verified by type check, build and curl.

## Prompt 5 — Final wrap-up (scope frozen)

````text
Prompt 5 — Final wrap-up (scope frozen)

Brief reasoning, then act. Scope is frozen: no new features, no refactors, no UI changes, no browser testing. Do NOT start, stop or kill any running server and do NOT reset data; the app is in use for review.
1. Append this prompt verbatim to PROMPTS.md.
2. On main, run the backend type check and the frontend build. If either fails, fix only that with the smallest possible edit on branch fix/final-checks, then merge and push it in one command.
3. README final check (edit only what is missing): app name + tagline, problem, solution, features by role including the Smart Seat Assistant (rule-based), stack, how to run (./run.sh, --reset), demo accounts table (password 123456), demo flow in 6 steps, design decisions and trade-offs, AI tools and MCP used (prompts drafted in a Claude chat on Opus, executed in Claude Code with the Context7 MCP, read-only review in Cursor), known limitations.
4. PROMPTS.md: prompts 1–5 present, numbered and verbatim, each with an outcome line. Never edit prompt text.
5. Use git ls-files to confirm no .env, *.db, node_modules, dist or design-ref files are committed; remove from tracking only if found.
6. Commit "docs: final wrap-up", push main, then verify that git status is clean and run git log origin/main -1 --oneline.
7. Final report (max 10 lines): app name, features, standout feature, how to run, git status, known limitations, demo flow. Then stop.
````

**Outcome:** Accepted — type check and build passed on main, so no fix branch was needed; README completed with problem, solution, features by role, stack, a 6-step demo flow, design decisions and AI tools; no .env, database, node_modules, dist or design-ref files are tracked; running servers and data were left untouched.
