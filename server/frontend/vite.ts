import path from 'path';
import express, { type Express } from 'express';
import { createServer as createViteServer } from 'vite';

/**
 * Serve o frontend:
 *  - development → Vite em middleware mode (HMR).
 *  - produção/Apps → build estático de dist/ com fallback SPA para index.html.
 *
 * Deve ser montado DEPOIS das rotas de API (o catch-all '*' captura o resto).
 */
export async function mountFrontend(app: Express): Promise<void> {
  if (process.env.NODE_ENV === 'development') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}
