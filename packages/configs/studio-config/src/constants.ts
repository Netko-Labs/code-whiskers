export const REQUIRED_PRODUCTION_ENV = [
  'BASE_URL',
  'DATABASE_URL',
  'AUTH_SECRET',
  'ENCRYPTION_KEY',
  'WHISKERS_URL',
  'INTERNAL_TOKEN',
] as const
export const MIN_AUTH_SECRET_LENGTH = 32
export const MIN_AUTH_SECRET_DISTINCT_CHARS = 12
export const ADDRESS_ENV = ['BASE_URL', 'WHISKERS_URL'] as const
export const DSN_ENV = ['SENTRY_DSN', 'VITE_SENTRY_DSN'] as const
/** Both sample env files carry it, so everyone knows it. */
export const DEVELOPMENT_INTERNAL_TOKEN = 'code-whiskers-development'
