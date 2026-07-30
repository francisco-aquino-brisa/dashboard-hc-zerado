import express, { type Express } from 'express';
import cors from 'cors';
import apiRoutes from './routes';
import { mountFrontend } from './frontend/vite';
import { errorHandler } from './middlewares/errorHandler';

/**
 * Monta a aplicação Express (middlewares + rotas + frontend + error handler).
 *
 * Ordem importa:
 *   1. middlewares base (cors, json)
 *   2. rotas de API (/api/*)
 *   3. frontend (vite dev ou build estático) — catch-all para o SPA
 *   4. errorHandler — SEMPRE por último (assinatura de 4 args)
 */
export async function createApp(): Promise<Express> {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.use('/api', apiRoutes);

  await mountFrontend(app);

  app.use(errorHandler);

  return app;
}
