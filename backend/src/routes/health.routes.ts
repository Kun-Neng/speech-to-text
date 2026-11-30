import { Router } from 'express';

import type { VllmClient } from '../clients/vllm.client.js';

/** GET /api/health → 後端本身與 vLLM 的存活狀態 */
export function healthRouter(vllm: VllmClient): Router {
  const router = Router();
  router.get('/', async (_req, res) => {
    const vllmUp = await vllm.health();
    res.status(vllmUp ? 200 : 503).json({ api: 'ok', vllm: vllmUp ? 'ok' : 'down' });
  });
  return router;
}
