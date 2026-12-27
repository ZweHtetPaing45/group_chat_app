import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../domain/models.js';
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof ZodError || err instanceof SyntaxError) {
    res.status(400).json({error:{code:'INVALID_REQUEST',message:'The request is invalid.'}}); return;
  }
  if (err instanceof AppError) { res.status(err.status).json({error:{code:err.code,message:err.message}}); return; }
  const status = typeof err === 'object' && err !== null && 'status' in err && err.status === 413 ? 413 : 500;
  console.error('Request failed', {status});
  res.status(status).json({error:{code:'REQUEST_FAILED',message:status===413?'Request too large.':'An unexpected error occurred.'}});
};

