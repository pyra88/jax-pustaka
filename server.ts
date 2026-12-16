import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import healthHandler from './api/health.ts';
import authMeHandler from './api/auth/me.ts';
import adminVerifyHandler from './api/admin/verify.ts';
import adminMemberRoleHandler from './api/admin/members/[uid]/role.ts';
import pdfUploadHandler from './api/pdfs/upload.ts';
import pdfByIdHandler from './api/pdfs/[fileId].ts';
import quizSubmitHandler from './api/quizzes/submit.ts';
import type { ApiRequest, ApiResponse } from './server/lib/http.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function wrapHandler(handler: (req: ApiRequest, res: ApiResponse) => Promise<void>) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    handler(req as ApiRequest, res as ApiResponse).catch(next);
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Mount the exact same serverless function handlers used on Vercel.
  // Static routes are registered before dynamic :fileId routes.
  app.all('/api/health', wrapHandler(healthHandler));
  app.all('/api/auth/me', wrapHandler(authMeHandler));
  app.all('/api/admin/verify', wrapHandler(adminVerifyHandler));
  app.all('/api/admin/members/:uid/role', wrapHandler(adminMemberRoleHandler));
  app.all('/api/pdfs/upload', wrapHandler(pdfUploadHandler));
  app.all('/api/pdfs/:fileId', wrapHandler(pdfByIdHandler));
  app.all('/api/quizzes/submit', wrapHandler(quizSubmitHandler));

  const isProduction = process.env.NODE_ENV === 'production';
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  // Fallback JSON error handler for API routes
  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      console.error('Unhandled server error:', err instanceof Error ? err.message : err);
      if (req.path.startsWith('/api/')) {
        res.status(500).json({ error: 'Terjadi kesalahan internal pada server.' });
        return;
      }
      res.status(500).send('Internal Server Error');
    }
  );

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Pustaka Aksara server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Pustaka Aksara server:', err);
  process.exit(1);
});
