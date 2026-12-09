import type { IncomingMessage, ServerResponse } from 'node:http';

export default function handler(
  req: IncomingMessage & { method?: string },
  res: ServerResponse,
): void {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD');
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
