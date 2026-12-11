import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import serviceRoutes from './routes/services.js';
import deploymentRoutes from './routes/deployments.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

// The app is built separately from listen() so tests can import it
export function createApp({ clientOrigin } = {}) {
  const app = express();
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json());

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/deployments', deploymentRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
