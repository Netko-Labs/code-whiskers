import { isValidDsn } from '@code-whiskers/observability'
import {
  ADDRESS_ENV,
  DEVELOPMENT_INTERNAL_TOKEN,
  DSN_ENV,
  MIN_AUTH_SECRET_DISTINCT_CHARS,
  MIN_AUTH_SECRET_LENGTH,
  REQUIRED_PRODUCTION_ENV,
} from './constants'

/**
 * Refuses to boot a production server missing what it cannot run without. Returns warnings for
 * what is merely weak, so an existing deploy is never bricked by a stricter rule.
 */
export function assertProductionEnv(env: NodeJS.ProcessEnv = process.env): string[] {
  if (env.NODE_ENV !== 'production') return []
  const missing = REQUIRED_PRODUCTION_ENV.filter((name) => !env[name])
  if (missing.length > 0) throw new Error(`production requires ${missing.join(', ')}`)
  if (env.INTERNAL_TOKEN === DEVELOPMENT_INTERNAL_TOKEN) {
    throw new Error('production refuses the INTERNAL_TOKEN of the sample env files')
  }
  const secret = env.AUTH_SECRET ?? ''
  const isWeak =
    secret.length < MIN_AUTH_SECRET_LENGTH || new Set(secret).size < MIN_AUTH_SECRET_DISTINCT_CHARS
  const warnings = isWeak ? ['AUTH_SECRET is weak: generate one with openssl rand -base64 32'] : []
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    warnings.push('nobody can sign in: set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET')
  }
  for (const name of ADDRESS_ENV) {
    if (!/^https?:\/\//.test(env[name] ?? '')) {
      warnings.push(`${name} leads nowhere: it has to begin with http:// or https://`)
    }
  }
  for (const name of DSN_ENV) {
    const dsn = env[name]
    if (dsn && !isValidDsn(dsn))
      warnings.push(`${name} is ignored: expected https://<key>@<host>/<id>`)
  }
  return warnings
}
