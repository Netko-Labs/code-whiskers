import type { ZodType } from 'zod'
import type { GithubAccount } from './types'

/** The first problem zod reports for a form value, or null when it parses. */
export function formError(schema: ZodType, value: unknown): string | null {
  const result = schema.safeParse(value)
  return result.success ? null : (result.error.issues[0]?.message ?? 'Check this value')
}

/** Where GitHub configures this App's access for one installation. */
export function installationSettingsUrl(account: GithubAccount): string {
  return account.accountType === 'Organization'
    ? `https://github.com/organizations/${account.login}/settings/installations/${account.installationId}`
    : `https://github.com/settings/installations/${account.installationId}`
}

/** Where an organization's owner adds and removes people. */
export function githubPeopleUrl(login: string): string {
  return `https://github.com/orgs/${login}/people`
}
