export default () => {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const jwtAccessSecret = process.env.JWT_ACCESS_SECRET;

  if (nodeEnv === 'production' && (!jwtAccessSecret || jwtAccessSecret.length < 32)) {
    throw new Error('JWT_ACCESS_SECRET must be configured with at least 32 characters in production.');
  }

  return {
    nodeEnv,
    port: parseInt(process.env.PORT ?? '3000', 10),
    host: process.env.HOST ?? '0.0.0.0',
    apiPrefix: process.env.API_PREFIX ?? 'api/v1',
    corsOrigin: process.env.CORS_ORIGIN ?? '*',
    storageRoot: process.env.STORAGE_ROOT ?? './storage',
    jwt: {
      accessSecret: jwtAccessSecret ?? 'arpiva-dev-only-fallback-secret-change-me',
      accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
      refreshExpiresDays: parseInt(process.env.JWT_REFRESH_EXPIRES_DAYS ?? '7', 10),
    },
    passwordReset: {
      expiresMinutes: parseInt(process.env.PASSWORD_RESET_EXPIRES_MINUTES ?? '15', 10),
      allowDevPreview:
        nodeEnv !== 'production' &&
        (process.env.ALLOW_DEV_RESET_TOKEN_PREVIEW ?? 'false').toLowerCase() === 'true',
    },
  };
};
