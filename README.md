# DineSync

Bookings, tables and guests, always in sync.

DineSync handles reservations and live seating for Saffron & Sage, a fictional restaurant in Baner, Pune. Guests book online, hosts run the floor and the waitlist, and admins manage tables and staff roles. All data is synthetic, and the app runs fully offline with no API keys.

## Features

- **Smart Seat Assistant (rule-based):** the Seat dialog ranks the 3 best free tables (fewest spare seats, then the most free time before the next booking) with a reason for each, the waitlist form quotes a wait based on when a fitting table frees up, and occupied tiles show when they free up.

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

## Demo flow (about 5 minutes)

1. **Log in as the host.** The Service screen shows the live floor by zone: seated parties and how long they have been seated, tables reserved soon, a table being cleaned and one out of service.
2. **Seat a booking.** Open **Upcoming**, where late bookings are flagged, and click **Seat**. The Seat dialog only offers free tables that fit the party for its whole stay.
3. **Handle a walk-in.** On the **Waitlist** tab, add a walk-in, then seat them.
4. **Turn a table.** Click an occupied table and choose **Complete**, and the table switches to cleaning. Open it again and choose **Mark ready**.
5. **Take a phone booking.** On **Book a table**, choose the party size, date and time. Full time slots are disabled and show the reason. Confirming gives a `DS-XXXX` reference.
6. **Check the dashboard.** It shows covers today, live occupancy, the waitlist, the 30-day no-show rate, covers by hour and arrivals in the next hour, each with a Seat button.
7. **Log in as the customer.** Book a table, then cancel it from **My reservations**.
8. **Log in as the admin.** In **Tables**, add or edit a table or set it out of service; a table with future bookings can't be deleted. In **Users**, change a role.

## Known limitations

- There is only one restaurant. Opening hours, turn times and the cleaning buffer are fixed in code, and times are local with no time-zone handling.
- New bookings still get the smallest free table that fits; the rule-based suggestions apply when seating. Tables can't be combined yet.
- There are no automated tests yet.
- The floor and dashboard refresh by polling every 30 to 60 seconds instead of receiving live updates.
- There are no email or SMS confirmations, deposits or payments.
- The session token is stored in localStorage, with no refresh tokens. The app has a light theme only.
