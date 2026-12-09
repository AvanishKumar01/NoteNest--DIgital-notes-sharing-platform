import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type ServiceAccount,
} from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

const MAX_BODY_BYTES = 22 * 1024 * 1024;

interface SummarizeRequestBody {
  title?: string;
  subject?: string;
  subjectCode?: string;
  semester?: number;
  unit?: number;
  description?: string;
  pdfBase64?: string;
}

type SummarizeRequest = IncomingMessage & {
  method?: string;
  body?: unknown;
  _body?: boolean;
};

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function getFirebaseProjectIdFromConfig(): string | undefined {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '..', 'firebase-applet-config.json'),
  ];

  for (const configPath of candidates) {
    try {
      if (fs.existsSync(configPath)) {
        const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
          projectId?: string;
        };
        if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
          return parsed.projectId;
        }
      }
    } catch {
      // Ignore unreadable config
    }
  }
  return undefined;
}

function resolveFirebaseProjectId(): string | undefined {
  const envProjectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (envProjectId) {
    return envProjectId;
  }
  return getFirebaseProjectIdFromConfig();
}

function normalizePrivateKey(raw?: string): string | undefined {
  if (!raw) {
    return undefined;
  }
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, '\n');
}

function getFirebaseAdminAuth() {
  if (getApps().length > 0) {
    return getAuth(getApp());
  }

  const projectId = resolveFirebaseProjectId();
  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();

  if (rawServiceAccount) {
    let parsed: ServiceAccount & {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    try {
      parsed = JSON.parse(rawServiceAccount) as ServiceAccount & {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
    } catch {
      throw new Error(
        'FIREBASE_SERVICE_ACCOUNT_KEY is not valid JSON. Please check your server environment variables.',
      );
    }
    if (parsed.private_key) {
      parsed.private_key = normalizePrivateKey(parsed.private_key);
    }
    const resolvedProjectId = parsed.project_id || projectId;
    const app = initializeApp({
      credential: cert(parsed),
      ...(resolvedProjectId ? { projectId: resolvedProjectId } : {}),
    });
    return getAuth(app);
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  if (clientEmail && privateKey) {
    if (!projectId) {
      throw new Error(
        'FIREBASE_PROJECT_ID is required when using FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.',
      );
    }
    const app = initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      projectId,
    });
    return getAuth(app);
  }

  // Fallback uses projectId-only initialization (verifies Firebase ID tokens via Google public JWKS)
  const app = initializeApp(projectId ? { projectId } : {});
  return getAuth(app);
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured in server environment variables.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

class HttpBodyError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function normalizeParsedBody(raw: unknown): SummarizeRequestBody {
  if (raw == null || raw === '') {
    return {};
  }
  if (typeof raw === 'string') {
    try {
      return (JSON.parse(raw) ?? {}) as SummarizeRequestBody;
    } catch {
      throw new HttpBodyError(400, 'Invalid JSON request body.');
    }
  }
  if (Buffer.isBuffer(raw)) {
    try {
      return (JSON.parse(raw.toString('utf8')) ?? {}) as SummarizeRequestBody;
    } catch {
      throw new HttpBodyError(400, 'Invalid JSON request body.');
    }
  }
  if (typeof raw === 'object') {
    return raw as SummarizeRequestBody;
  }
  throw new HttpBodyError(400, 'Invalid JSON request body.');
}

async function readJsonBody(req: SummarizeRequest): Promise<SummarizeRequestBody> {
  if (req._body || req.body !== undefined || req.readableEnded) {
    try {
      return normalizeParsedBody(req.body);
    } catch (err) {
      if (err instanceof HttpBodyError) {
        throw err;
      }
      throw new HttpBodyError(400, 'Invalid JSON request body.');
    }
  }

  return new Promise<SummarizeRequestBody>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk: Buffer | string) => {
      if (settled) {
        return;
      }
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        reject(
          new HttpBodyError(
            413,
            'Request payload is too large for inline PDF processing. Try generating a summary from note metadata.',
          ),
        );
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) {
        return;
      }
      settled = true;
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        resolve(text ? (JSON.parse(text) as SummarizeRequestBody) : {});
      } catch {
        reject(new HttpBodyError(400, 'Invalid JSON request body.'));
      }
    });

    req.on('error', () => {
      if (settled) {
        return;
      }
      settled = true;
      reject(new HttpBodyError(400, 'Failed to read request body.'));
    });
  });
}

export default async function handler(
  req: SummarizeRequest,
  res: ServerResponse,
): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'POST, OPTIONS');
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const authHeader = req.headers.authorization;
    const idToken =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';

    if (!idToken) {
      sendJson(res, 401, {
        error:
          'Authentication required. Please sign in to generate AI study summaries.',
      });
      return;
    }

    try {
      const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken);
      if (!decoded.email_verified) {
        sendJson(res, 403, {
          error:
            'Please verify your email address before generating AI summaries.',
        });
        return;
      }
    } catch (authError) {
      const authMessage =
        authError instanceof Error &&
        (authError.message.includes('FIREBASE_SERVICE_ACCOUNT_KEY') ||
          authError.message.includes('FIREBASE_PROJECT_ID'))
          ? authError.message
          : 'Invalid or expired Firebase authentication token.';
      sendJson(res, 401, { error: authMessage });
      return;
    }

    const body = await readJsonBody(req);
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';

    if (!title || !subject) {
      sendJson(res, 400, {
        error: 'Both note title and subject are required to generate a summary.',
      });
      return;
    }

    const ai = getGeminiClient();
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
    const hasPdf =
      typeof body.pdfBase64 === 'string' && body.pdfBase64.length > 0;

    const promptText = [
      'Create a concise, exam-ready academic study summary for a GLA University student.',
      `Course: ${subject} (${typeof body.subjectCode === 'string' && body.subjectCode.trim() ? body.subjectCode.trim() : 'Core'})`,
      `Semester ${body.semester ?? '-'}, Unit ${body.unit ?? '-'}`,
      `Note Title: ${title}`,
      typeof body.description === 'string' && body.description.trim()
        ? `Note Description: ${body.description.trim()}`
        : '',
      hasPdf
        ? 'Analyze the attached PDF document carefully and base your summary directly on its contents.'
        : 'Base the structured study guide on the note title, unit, and description provided.',
    ]
      .filter(Boolean)
      .join('\n');

    const contents = hasPdf
      ? {
          parts: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: body.pdfBase64 as string,
              },
            },
            { text: promptText },
          ],
        }
      : promptText;

    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction:
          'You are an academic study assistant for university engineering students. Keep explanations crisp, accurate, and directly useful for mid-term and end-term revision.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overview: {
              type: Type.STRING,
              description:
                '2 to 3 concise sentences summarizing the scope and core concepts of these notes.',
            },
            keyTopics: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                '4 to 6 key concepts, definitions, or theorems covered in the notes.',
            },
            examFocus: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                '3 to 4 practical exam revision checkpoints or common question patterns.',
            },
          },
          required: ['overview', 'keyTopics', 'examFocus'],
        },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      sendJson(res, 502, {
        error: 'The AI model returned an empty response. Please try again.',
      });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      overview: string;
      keyTopics: string[];
      examFocus: string[];
    };

    sendJson(res, 200, {
      summary: {
        overview: parsed.overview,
        keyTopics: Array.isArray(parsed.keyTopics) ? parsed.keyTopics : [],
        examFocus: Array.isArray(parsed.examFocus) ? parsed.examFocus : [],
        sourceType: hasPdf ? 'pdf' : 'metadata',
        generatedAt: new Date().toISOString().slice(0, 10),
      },
    });
  } catch (err) {
    if (err instanceof HttpBodyError) {
      sendJson(res, err.status, { error: err.message });
      return;
    }
    const message =
      err instanceof Error ? err.message : 'Unexpected server error.';
    const statusCode = message.includes('GEMINI_API_KEY')
      ? 500
      : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
        ? 429
        : 500;
    sendJson(res, statusCode, { error: message });
  }
}
