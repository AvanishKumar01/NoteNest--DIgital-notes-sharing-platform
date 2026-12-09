import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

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

function getFirebaseProjectId(): string | undefined {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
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
  return undefined;
}

function getFirebaseAdminAuth() {
  const projectId = getFirebaseProjectId();
  const app = getApps().length
    ? getApp()
    : initializeApp(projectId ? { projectId } : {});
  return getAuth(app);
}

interface SummarizeRequestBody {
  title?: string;
  subject?: string;
  subjectCode?: string;
  semester?: number;
  unit?: number;
  description?: string;
  pdfBase64?: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '22mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'notenest-api' });
  });

  app.post(
    '/api/notes/summarize',
    async (req: Request, res: Response): Promise<void> => {
      try {
        const authHeader = req.headers.authorization;
        const idToken =
          typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
            ? authHeader.slice(7).trim()
            : '';

        if (!idToken) {
          res.status(401).json({
            error: 'Authentication required. Please sign in to generate AI study summaries.',
          });
          return;
        }

        try {
          const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken);
          if (!decoded.email_verified) {
            res.status(403).json({
              error: 'Please verify your email address before generating AI summaries.',
            });
            return;
          }
        } catch {
          res.status(401).json({
            error: 'Invalid or expired Firebase authentication token.',
          });
          return;
        }

        const body = req.body as SummarizeRequestBody;
        const title = body.title?.trim();
        const subject = body.subject?.trim();

        if (!title || !subject) {
          res.status(400).json({
            error: 'Both note title and subject are required to generate a summary.',
          });
          return;
        }

        const ai = getGeminiClient();
        const hasPdf =
          typeof body.pdfBase64 === 'string' && body.pdfBase64.length > 0;

        const promptText = [
          `Create a concise, exam-ready academic study summary for a GLA University student.`,
          `Course: ${subject} (${body.subjectCode || 'Core'})`,
          `Semester ${body.semester ?? '-'}, Unit ${body.unit ?? '-'}`,
          `Note Title: ${title}`,
          body.description ? `Note Description: ${body.description}` : '',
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
          model: 'gemini-4-hydrogen',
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
          res.status(502).json({
            error: 'The AI model returned an empty response. Please try again.',
          });
          return;
        }

        const parsed = JSON.parse(rawText) as {
          overview: string;
          keyTopics: string[];
          examFocus: string[];
        };

        res.json({
          summary: {
            overview: parsed.overview,
            keyTopics: Array.isArray(parsed.keyTopics) ? parsed.keyTopics : [],
            examFocus: Array.isArray(parsed.examFocus) ? parsed.examFocus : [],
            sourceType: hasPdf ? 'pdf' : 'metadata',
            generatedAt: new Date().toISOString().slice(0, 10),
          },
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unexpected server error.';
        const statusCode = message.includes('GEMINI_API_KEY')
          ? 500
          : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
            ? 429
            : 500;
        res.status(statusCode).json({ error: message });
      }
    },
  );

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
