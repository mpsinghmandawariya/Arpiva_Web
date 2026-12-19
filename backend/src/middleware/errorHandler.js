export function errorHandler(err, _req, res, _next) {
  if (err?.code === 11000) {
    return res.status(409).json({
      statusCode: 409,
      message: 'A record with the provided unique value already exists.',
    });
  }
  if (err?.name === 'CastError') {
    return res.status(400).json({
      statusCode: 400,
      message: 'Invalid identifier format.',
    });
  }
  if (err?.name === 'ZodError') {
    return res.status(400).json({
      statusCode: 400,
      message: err.issues?.[0]?.message ?? 'Validation failed.',
    });
  }
  const status = err?.statusCode || err?.status || 500;
  return res.status(status).json({
    statusCode: status,
    message: err?.message || 'Internal server error.',
  });
}
