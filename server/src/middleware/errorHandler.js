const { ZodError } = require('zod');
const ApiError = require('../utils/ApiError');
const { env } = require('../config/env');

function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    const payload = {
      error: {
        code: err.code,
        message: err.message,
      },
    };
    if (err.details) {
      payload.error.details = err.details;
    }
    return res.status(err.statusCode).json(payload);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details,
      },
    });
  }

  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Request body exceeds 100 KB limit',
      },
    });
  }

  if (err && err.name === 'CastError') {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: `Invalid identifier for ${err.path || 'id'}`,
        details: [{ field: err.path || 'id', message: 'Malformed ObjectId' }],
      },
    });
  }

  if (err && err.code === 11000) {
    return res.status(409).json({
      error: {
        code: 'DUPLICATE_KEY',
        message: 'A record with the same unique key already exists',
      },
    });
  }

  if (env.NODE_ENV !== 'production' && env.NODE_ENV !== 'test') {
    // eslint-disable-next-line no-console
    console.error(err);
  }

  const payload = {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred',
    },
  };

  if (env.NODE_ENV === 'development' && err && err.stack) {
    payload.error.details = [{ field: 'stack', message: err.stack }];
  }

  return res.status(500).json(payload);
}

module.exports = {
  notFound,
  errorHandler,
};
