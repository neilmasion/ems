import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';

/**
 * Global Express error handling middleware.
 * Formats Zod validation errors, Prisma database errors, and generic server errors.
 */
export function errorHandler(err, req, res, next) {
  console.error('[Error Handler]', err);

  // Handle Zod validation errors
  if (err instanceof ZodError || err.name === 'ZodError') {
    const formattedErrors = err.errors ? err.errors.map((e) => ({
      field: e.path.join('.'),
      message: e.message
    })) : [];

    return res.status(400).json({
      error: 'Validation error',
      details: formattedErrors
    });
  }

  // Handle Prisma Known Request Errors
  if (err instanceof Prisma.PrismaClientKnownRequestError || err.code?.startsWith('P')) {
    switch (err.code) {
      case 'P2002': {
        const fields = Array.isArray(err.meta?.target) ? err.meta.target.join(', ') : err.meta?.target;
        return res.status(409).json({
          error: `Unique constraint failed: A record with this ${fields || 'value'} already exists.`
        });
      }
      case 'P2025': {
        return res.status(404).json({
          error: err.meta?.cause || 'Requested record not found.'
        });
      }
      case 'P2003': {
        return res.status(400).json({
          error: 'Foreign key constraint violation.'
        });
      }
      default:
        break;
    }
  }

  // Custom HTTP status attached to error
  const statusCode = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  return res.status(statusCode).json({
    error: message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
}
