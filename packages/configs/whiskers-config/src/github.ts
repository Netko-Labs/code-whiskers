import { createPrivateKey } from 'node:crypto'
import type { GithubProblems, WhiskersConfig } from '@code-whiskers/whiskers-domain'
import { setting } from './utils'

/** An env file escapes the line breaks of a key it carried; octokit reads that form as well. */
const pemIn = (base64: string): string =>
  Buffer.from(base64, 'base64').toString('utf8').replaceAll('\\n', '\n')

export function githubConfigFrom(env: NodeJS.ProcessEnv): WhiskersConfig['github'] {
  return {
    token: env.GITHUB_TOKEN ?? '',
    webhookSecret: env.GITHUB_WEBHOOK_SECRET ?? '',
    appId: env.GITHUB_APP_ID ?? '',
    appPrivateKey: pemIn(env.GITHUB_APP_PRIVATE_KEY_B64 ?? ''),
    botHandle: setting(env, 'GITHUB_BOT_HANDLE') ?? 'code-whiskers',
  }
}

function isPrivateKey(pem: string): boolean {
  try {
    createPrivateKey(pem)
    return true
  } catch {
    return false
  }
}

/** Why this worker cannot act as its GitHub App, as what to do about it; null when it can. */
export function githubAppProblem({
  appId,
  appPrivateKey,
}: WhiskersConfig['github']): string | null {
  const unset = [
    ...(appId ? [] : ['GITHUB_APP_ID']),
    ...(appPrivateKey ? [] : ['GITHUB_APP_PRIVATE_KEY_B64']),
  ]
  if (unset.length > 0) return `set ${unset.join(' and ')} on the worker`
  return isPrivateKey(appPrivateKey)
    ? null
    : 'set GITHUB_APP_PRIVATE_KEY_B64 on the worker to the whole .pem file in base64: what it holds is no private key'
}

/** By the name of the variable that mends it, never by its value. */
export function githubProblemsOf(github: WhiskersConfig['github'], isDev: boolean): GithubProblems {
  const isAppSet = Boolean(github.appId && github.appPrivateKey)
  return {
    // A personal token reads and reviews too, but nobody uses it once there is an App.
    app: github.token && !isAppSet ? null : githubAppProblem(github),
    // Unsigned webhooks pass in development.
    webhooks: github.webhookSecret || isDev ? null : 'set GITHUB_WEBHOOK_SECRET on the worker',
  }
}
