# DineSync

Bookings, tables and guests, always in sync.

DineSync handles reservations and live seating for Saffron & Sage, a fictional restaurant in Baner, Pune. Guests book online, hosts run the floor and the waitlist, and admins manage tables and staff roles. All data is synthetic, and the app runs fully offline with no API keys.

## Problem

Restaurants take bookings by phone, online and at the door, often tracked on paper or in separate tools. Tables get double booked, walk-ins hear guessed wait times, no-shows go unnoticed, and hosts can't see at a glance which table frees up next. Each mistake costs covers and goodwill on the busiest nights.

## Solution

DineSync puts guests and staff on one schedule. Each table's time is held as a window: the start, plus the turn time for the party size, plus a 10-minute cleaning buffer. Every booking and every seat change is checked against those windows inside a database transaction, so a table can't be double booked. Guests book in under a minute, hosts run the night from a live floor plan and waitlist, and managers see the numbers on one dashboard.

## Features

### Guests

- Register and log in, then book a table: party size, date and 15-minute time slots, where full slots are disabled and show why. Add an occasion and requests, and get a `DS-XXXX` reference.
- **My reservations** lists upcoming and past visits, and an upcoming booking can be cancelled.

### Hosts

- **Smart Seat Assistant (rule-based):** the Seat dialog ranks the 3 best free tables (fewest spare seats, then the most free time before the next booking) with a reason for each, the waitlist form quotes a wait based on when a fitting table frees up, and occupied tiles show when they free up.
- **Service** screen: the live floor by zone, with tiles sized by capacity, a status for each table (available, reserved soon, occupied, cleaning, out of service) and a 30-second refresh.
- A side sheet per table to complete a party, mark the table ready, or seat the next booking or a walk-in. **Upcoming** flags late bookings (Seat, No-show, Cancel), and the **Waitlist** handles walk-ins (Seat, Left).
- Phone bookings, a **Reservations** list with search, filters, sorting and status actions, and a **Dashboard** with four KPIs, covers by hour and arrivals in the next hour.

### Admins

- Everything a host can do, plus **Tables** (add, edit, delete or set out of service) and **Users** (change a role).

## Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, shadcn/ui on Radix, React Router, Axios, Recharts, Lucide icons, Sonner toasts and the Manrope font, bundled for offline use.
- **Backend:** Node.js, Express 5, TypeScript run with tsx, SQLite through better-sqlite3, zod, JSON Web Tokens, bcryptjs, helmet and express-rate-limit.

## Run it

You need Node.js 20.19+ or 22.12+ and npm.

```bash
./run.sh           # installs dependencies on first run, seeds the database if it is empty, starts both apps
./run.sh --reset   # wipes and reseeds the demo data first
```

Open http://localhost:5173. The API runs on http://localhost:4000, and Ctrl+C stops both. On first run, `backend/.env` is created from `backend/.env.example`.

The demo data is generated relative to the current time. Run `./run.sh --reset` just before a demo so today's floor is busy and has a late booking.

## Demo accounts

Every password is `123456`. The login page also has one-click buttons for the admin, a host and a customer.

| Role | Name | Email |
|---|---|---|
| Admin | Yugandhar Sarode | yugandhar@yopmail.com |
| Host | Kundansing Gahirwar | kundansing@yopmail.com |
| Host | Mandar Dhadve | mandar@yopmail.com |
| Customer | Kunal Mane | kunal@yopmail.com |
| Customer | Shubham Kamble | shubham@yopmail.com |
| Customer | Ronit Joshi | ronit@yopmail.com |

## Demo flow (6 steps, about 5 minutes)

1. **Log in as the host.** The Service screen shows the live floor by zone: seated parties with how long they have been seated and when the table frees up, tables reserved soon, a table being cleaned and one out of service.
2. **Seat a booking with the Smart Seat Assistant.** Open **Upcoming**, where late bookings are flagged, and click **Seat**. The dialog ranks the best free tables with a reason for each and preselects the best match.
3. **Run the waitlist and turn a table.** On the **Waitlist** tab, enter a walk-in to see the wait quote, add them, then seat them. Click an occupied table and choose **Complete**, so it switches to cleaning, then choose **Mark ready**.
4. **Take a phone booking.** On **Book a table**, choose the party size, date and time. Full time slots are disabled and show the reason. Confirming gives a `DS-XXXX` reference.
5. **Check the dashboard.** It shows covers today, live occupancy, the waitlist, the 30-day no-show rate, covers by hour and arrivals in the next hour, each with a Seat button.
6. **Switch roles.** As the customer, book a table, then cancel it from **My reservations**. As the admin, edit a table in **Tables** (a table with future bookings can only be set out of service, not deleted) and change a role in **Users**.

## Design decisions and trade-offs

- **SQLite in process.** There's nothing to install and it runs offline. Bookings and seat changes run in `BEGIN IMMEDIATE` transactions, so two hosts can't take the same table at once. The trade-off is one server for one restaurant.
- **Occupancy is derived, not stored.** A table is occupied while a seated reservation points at it, so the floor can't drift out of sync. Only cleaning and out of service are stored on the table.
- **A strict status machine.** The allowed moves are waiting to seated or cancelled, booked to seated, cancelled or no-show, and seated to completed. Anything else returns 409, and completing a party sets its table to cleaning.
- **Local time strings.** Dates and times are plain local `YYYY-MM-DD` and `HH:mm` strings. That's simple and right for one restaurant, but it wouldn't work across time zones.
- **One config-driven CRUD template.** A backend `crudRouter` and a frontend `ResourcePage` power Reservations, Tables and Users, with search, filters, sorting and pagination.
- **Rule-based suggestions, not AI.** Seat suggestions and wait quotes are deterministic, explain themselves and run offline. The trade-off is that they don't learn from past nights.
- **Polling, not WebSockets.** Polling is simpler and robust, but the floor can lag by up to 30 seconds.
- **Security basics on every route.** helmet, a rate-limited login with a generic error, parameterized queries, zod on every input, and role and ownership checks. The token lives in localStorage for simplicity.
- **One visual language.** A red accent and a navy sidebar. Status colors are defined once and always paired with an icon and text, and numbers use tabular figures.

## AI tools and MCP used

- Prompts were drafted in a Claude chat on Opus and executed in Claude Code. Every prompt and its outcome is logged in [PROMPTS.md](PROMPTS.md).
- Claude Code used the **Context7 MCP** server for current library docs: Vite, Tailwind CSS v4, shadcn/ui, React Router, Express and Recharts.
- A read-only code review ran in parallel in **Cursor**, in Ask mode.

## Known limitations

- There is only one restaurant. Opening hours, turn times and the cleaning buffer are fixed in code, and times are local with no time-zone handling.
- New bookings still get the smallest free table that fits; the rule-based suggestions apply when seating. Tables can't be combined yet.
- Wait quotes look at when a fitting table frees up, not at parties already ahead on the waitlist.
- There are no automated tests yet.
- The floor and dashboard refresh by polling every 30 to 60 seconds instead of receiving live updates.
- There are no email or SMS confirmations, deposits or payments.
- The session token is stored in localStorage, with no refresh tokens. The app has a light theme only.
