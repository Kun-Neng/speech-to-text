import multer from 'multer';

import { config } from '../config/env.js';

/** 音訊片段只放記憶體，直接 base64 轉送 vLLM，不落地 */
export const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadBytes, files: 1 },
});
