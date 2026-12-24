import { isValidDsn } from '@code-whiskers/observability'
import { DEVELOPMENT_INTERNAL_TOKEN, REQUIRED_PRODUCTION_ENV } from './constants'

/**
 * Refuses to boot a production worker missing what it cannot run without. Returns warnings for
 * what is set but unusable.
 */
export function assertProductionEnv(env: NodeJS.ProcessEnv = process.env): string[] {
  if (env.NODE_ENV !== 'production') return []
  const missing = REQUIRED_PRODUCTION_ENV.filter((name) => !env[name])
  if (missing.length > 0) throw new Error(`production requires ${missing.join(', ')}`)
  if (env.INTERNAL_TOKEN === DEVELOPMENT_INTERNAL_TOKEN) {
    throw new Error('production refuses the INTERNAL_TOKEN of the sample env files')
  }
  const warnings: string[] = []
  if (!env.GITHUB_WEBHOOK_SECRET) {
    warnings.push('every webhook from GitHub is refused: set GITHUB_WEBHOOK_SECRET')
  }
  const hasApp = Boolean(env.GITHUB_APP_ID && env.GITHUB_APP_PRIVATE_KEY_B64)
  if (!hasApp && !env.GITHUB_TOKEN) {
    warnings.push(
      'no pull request can be reviewed: set GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_B64',
    )
  }
  if (env.SENTRY_DSN && !isValidDsn(env.SENTRY_DSN)) {
    warnings.push('SENTRY_DSN is ignored: expected https://<key>@<host>/<id>')
  }
  return warnings
}
