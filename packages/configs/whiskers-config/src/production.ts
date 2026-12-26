import { isValidDsn } from '@code-whiskers/observability'
import { DEVELOPMENT_INTERNAL_TOKEN, REQUIRED_PRODUCTION_ENV } from './constants'
import { githubConfigFrom, githubProblemsOf } from './github'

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
  if (!/^https?:\/\//.test(env.WEB_BASE_URL ?? '')) {
    warnings.push('WEB_BASE_URL leads nowhere: it has to begin with http:// or https://')
  }
  const { app, webhooks } = githubProblemsOf(githubConfigFrom(env), false)
  if (webhooks) warnings.push(`every webhook from GitHub is refused: ${webhooks}`)
  if (app) warnings.push(`no pull request can be reviewed: ${app}`)
  if (env.SENTRY_DSN && !isValidDsn(env.SENTRY_DSN)) {
    warnings.push('SENTRY_DSN is ignored: expected https://<key>@<host>/<id>')
  }
  return warnings
}
