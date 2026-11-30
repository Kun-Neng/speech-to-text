// 組裝 Express app（不 listen），方便測試時注入假的 vLLM client
import cors from 'cors';
import express, { type Express } from 'express';

import { MockVllmClient } from './clients/mock-vllm.client.js';
import { VllmClient } from './clients/vllm.client.js';
import { config } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { healthRouter } from './routes/health.routes.js';
import { transcribeRouter } from './routes/transcribe.routes.js';
import { TranscriptionService } from './services/transcription.service.js';

export interface AppDeps {
  vllm?: VllmClient;
}

export function createApp({
  vllm = config.mockLlm ? new MockVllmClient() : new VllmClient(),
}: AppDeps = {}): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json());

  app.use('/api/health', healthRouter(vllm));
  app.use('/api/transcribe', transcribeRouter(new TranscriptionService(vllm)));

  app.use(errorHandler);
  return app;
}
