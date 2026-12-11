import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  status: number;
  details: unknown;

  constructor(status: number, message: string, details: unknown = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFound: RequestHandler = (_req, res) => {
  res.status(404).json({ error: 'Not found', details: null });
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Please check the highlighted fields',
      details: err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
    });
    return;
  }
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, details: err.details });
    return;
  }
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body is not valid JSON', details: null });
    return;
  }
  if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    const field = String(err.message).split('.').pop() ?? 'value';
    res.status(409).json({ error: `That ${field} is already in use`, details: [{ field, message: 'Already in use' }] });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.', details: null });
};
