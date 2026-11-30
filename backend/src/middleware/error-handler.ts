import type { ErrorRequestHandler } from 'express';
import multer from 'multer';

import { HttpError } from '../errors/http-error.js';
import type { ApiError } from '../types/transcribe.js';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  let status = 500;
  let message = 'internal error';

  if (err instanceof HttpError) {
    status = err.status;
    message = err.message;
  } else if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.message;
  }

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({ error: message } satisfies ApiError);
};
