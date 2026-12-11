import { env } from '../config/env.js';
import { openDb } from './connection.js';
import { applySchema, dropSchema } from './schema.js';
import { seedDatabase } from './seed.js';

const db = openDb(env.dbPath);
db.transaction(() => {
  dropSchema(db);
  applySchema(db);
})();
seedDatabase(db);
db.close();
console.log(`Database reset and reseeded at ${env.dbPath}`);
