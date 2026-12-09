import 'dotenv/config';
import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import healthHandler from '../api/health.ts';
import summarizeHandler from '../api/notes/summarize.ts';

export function createApiApp(): Express {
  const app = express();
  app.use(express.json({ limit: '22mb' }));

  app.get('/api/health', (req: Request, res: Response) => {
    healthHandler(req, res);
  });

  app.post('/api/notes/summarize', (req: Request, res: Response, next: NextFunction) => {
    void summarizeHandler(req, res).catch(next);
  });

  app.use(
    (
      err: unknown,
      req: Request,
      res: Response,
      next: NextFunction,
    ): void => {
      if (!req.path.startsWith('/api')) {
        next(err);
        return;
      }
      const typed = err as { type?: string; status?: number; message?: string };
      if (typed?.type === 'entity.too.large' || typed?.status === 413) {
        res.status(413).json({
          error:
            'Request payload is too large for inline PDF processing. Try generating a summary from note metadata.',
        });
        return;
      }
      if (err instanceof SyntaxError && typed?.status === 400) {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }
      res.status(500).json({
        error: typed?.message || 'Unexpected API server error.',
      });
    },
  );

  return app;
}
