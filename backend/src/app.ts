import express from 'express';
import helmet from 'helmet';
import type { DB } from './db/connection.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { requireRole } from './middleware/requireRole.js';
import { authRouter } from './routes/auth.js';
import { availabilityRouter } from './routes/availability.js';
import { dashboardRouter } from './routes/dashboard.js';
import { reservationsRouter } from './routes/reservations.js';
import { serviceRouter } from './routes/service.js';
import { tablesRouter } from './routes/tables.js';
import { usersRouter } from './routes/users.js';

export function createApp(db: DB) {
  const app = express();
  const auth = requireAuth(db);
  const staff = requireRole('admin', 'host');

  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });
  app.use('/api/auth', authRouter(db));
  app.use('/api/availability', auth, availabilityRouter(db));
  app.use('/api/reservations', auth, reservationsRouter(db));
  app.use('/api/tables', auth, tablesRouter(db));
  app.use('/api/users', auth, usersRouter(db));
  app.use('/api/service', auth, staff, serviceRouter(db));
  app.use('/api/dashboard', auth, staff, dashboardRouter(db));
  app.use('/api', notFound);
  app.use(errorHandler);

  return app;
}
