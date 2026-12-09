import type { IncomingMessage, ServerResponse } from 'node:http';

type HealthRequest = IncomingMessage & {
  method?: string;
};

type HealthResponse = ServerResponse & {
  status?: (code: number) => HealthResponse;
  json?: (body: unknown) => HealthResponse;
};

export default function handler(req: HealthRequest, res: HealthResponse): void {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'GET, HEAD, OPTIONS');
    res.end();
    return;
  }

  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD, OPTIONS');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Method not allowed.' }));
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  res.end(JSON.stringify({ ok: true, service: 'notenest-api' }));
}
