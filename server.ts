import 'dotenv/config';
import cookieParser from 'cookie-parser';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { initDatabase } from './server/db/store.ts';
import { analyticsRouter } from './server/routes/analyticsRoutes.ts';
import { aptitudeRouter } from './server/routes/aptitudeRoutes.ts';
import { authRouter } from './server/routes/authRoutes.ts';
import { gdRouter } from './server/routes/gdRoutes.ts';
import { interviewRouter } from './server/routes/interviewRoutes.ts';
import { resumeRouter } from './server/routes/resumeRoutes.ts';
import { attachGDSocketServer } from './server/socket/gdSocket.ts';

async function bootstrap() {
  const dbStatus = await initDatabase();

  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: dbStatus.mode, timestamp: new Date().toISOString() });
  });

  app.use('/api', authRouter);
  app.use('/api', resumeRouter);
  app.use('/api', aptitudeRouter);
  app.use('/api', gdRouter);
  app.use('/api', interviewRouter);
  app.use('/api', analyticsRouter);

  const server = http.createServer(app);
  attachGDSocketServer(server);

  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`[InterviewPro] Server listening on http://0.0.0.0:${port} (${dbStatus.mode})`);
  });
}

bootstrap().catch((err) => {
  console.error('[InterviewPro] Fatal startup error:', err);
  process.exit(1);
});
