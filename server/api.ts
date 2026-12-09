import 'dotenv/config';
import express, { type Express, type Request, type Response } from 'express';
import healthHandler from '../api/health.ts';

export function createApiApp(): Express {
  const app = express();

  app.get('/api/health', (req: Request, res: Response) => {
    healthHandler(req, res);
  });

  return app;
}
