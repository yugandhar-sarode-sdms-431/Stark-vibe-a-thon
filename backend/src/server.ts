import { createApp } from './app.js';
import { env } from './config/env.js';
import { openDb } from './db/connection.js';
import { isEmpty, seedDatabase } from './db/seed.js';

const db = openDb(env.dbPath);
if (isEmpty(db)) {
  seedDatabase(db);
  console.log('Seeded demo data for Saffron & Sage.');
}

createApp(db).listen(env.port, () => {
  console.log(`SeatWise API listening on http://localhost:${env.port}`);
});
