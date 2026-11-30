import { Router } from 'express';

import { config } from '../config/env.js';
import { HttpError } from '../errors/http-error.js';
import { audioUpload } from '../middleware/upload.js';
import type { TranscriptionService } from '../services/transcription.service.js';
import type { TranscribeResponse } from '../types/transcribe.js';

/** POST /api/transcribe  multipart: audio=<16kHz mono WAV ≤30s>, lang=<語言名稱> */
export function transcribeRouter(service: TranscriptionService): Router {
  const router = Router();

  router.post('/', audioUpload.single('audio'), async (req, res) => {
    if (!req.file) {
      throw new HttpError(400, 'missing audio');
    }

    const lang = (req.body?.lang as string | undefined)?.trim() || config.defaultLang;

    const text = await service.transcribe(req.file.buffer, lang);
    res.json({ text } satisfies TranscribeResponse);
  });

  return router;
}
