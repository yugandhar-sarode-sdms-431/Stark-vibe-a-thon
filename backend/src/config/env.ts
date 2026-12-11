import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendRoot = fileURLToPath(new URL('../../', import.meta.url));

try {
  process.loadEnvFile(path.join(backendRoot, '.env'));
} catch {}

export const env = {
  port: Number(process.env.PORT) || 4000,
  jwtSecret: process.env.JWT_SECRET || 'seatwise-local-dev-secret',
  accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || '12h',
  dbPath: path.resolve(backendRoot, process.env.DB_PATH || './data/app.db'),
};
