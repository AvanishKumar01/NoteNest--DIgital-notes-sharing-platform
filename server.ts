import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiApp } from './server/api.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(): number {
  const portArgIndex = process.argv.findIndex(
    (arg) => arg === '--port' || arg.startsWith('--port='),
  );
  if (portArgIndex !== -1) {
    const arg = process.argv[portArgIndex];
    const raw = arg.includes('=')
      ? arg.split('=')[1]
      : process.argv[portArgIndex + 1];
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }
  }
  return Number(process.env.PORT) || 3000;
}

const PORT = resolvePort();
const distDir = path.resolve(__dirname, 'dist');
const isDevRunner =
  process.execArgv.some((arg) => arg.includes('tsx')) ||
  process.env.npm_lifecycle_event === 'dev';
const hasBuiltDist = fs.existsSync(path.join(distDir, 'index.html'));
const isProduction =
  process.env.NODE_ENV === 'production' || (!isDevRunner && hasBuiltDist);

async function startServer() {
  const app = createApiApp();

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
