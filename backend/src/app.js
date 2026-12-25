import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { injectionSanitizer } from './middleware/security.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import donationsRoutes from './routes/donations.routes.js';
import incidentsRoutes from './routes/incidents.routes.js';
import marketplaceRoutes from './routes/marketplace.routes.js';
import ngosRoutes from './routes/ngos.routes.js';
import pickersRoutes from './routes/pickers.routes.js';
import publicRoutes from './routes/public.routes.js';
import usersRoutes from './routes/users.routes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: env.corsOrigin === '*' ? '*' : env.corsOrigin.split(',').map((o) => o.trim()),
      credentials: env.corsOrigin !== '*',
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(injectionSanitizer);

  const prefix = env.apiPrefix;
  app.use(`${prefix}/auth`, authRoutes);
  app.use(`${prefix}`, publicRoutes);
  app.use(`${prefix}`, usersRoutes);
  app.use(`${prefix}`, donationsRoutes);
  app.use(`${prefix}`, marketplaceRoutes);
  app.use(`${prefix}`, incidentsRoutes);
  app.use(`${prefix}/ngos`, ngosRoutes);
  app.use(`${prefix}/pickers`, pickersRoutes);
  app.use(`${prefix}/admin`, adminRoutes);

  app.use(errorHandler);
  return app;
}
