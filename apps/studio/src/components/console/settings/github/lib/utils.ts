import type { Installation, SyncResult } from '@/integrations/studio-api'
import { formatAge } from '@/shared/format-date'
import { failureReason } from '../../../shared/failure-reason'
import { STALE_AFTER_MS } from './constants'
import type { DecisionInput, InstallationState } from './types'

const countOf = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString()} ${count === 1 ? one : many}`

export function syncMessage(result: SyncResult): string {
  if (result.skipped) return 'No GitHub account is linked to this sign-in'
  const installations = countOf(result.organizations, 'account')
  const repositories = countOf(result.repositories, 'repository', 'repositories')
  return `GitHub lists ${installations} and ${repositories} for you`
}

/** The list as it will read once studio has the decision. */
export function withDecision(
  installations: Installation[],
  installationId: number,
  isApproved: boolean,
): Installation[] {
  return installations.map((installation) =>
    installation.installationId === installationId
      ? { ...installation, status: isApproved ? 'approved' : 'ignored' }
      : installation,
  )
}

const decided = ({ installation, isApproved }: DecisionInput) =>
  isApproved ? 'approved' : installation.status === 'approved' ? 'disconnected' : 'ignored'

export function decisionMessage(input: DecisionInput): string {
  const words = `${input.installation.login} is ${decided(input)}`
  return input.isApproved ? `${words}: its people can sign in now` : words
}

export function decisionFailure(input: DecisionInput, error: unknown): string {
  return `${input.installation.login} was not ${decided(input)}: ${failureReason(error)}`
}

/** The newest time GitHub listed any of them. */
export function lastCheckOf(approved: Installation[]): Date | null {
  return approved.reduce<Date | null>(
    (latest, { syncedAt }) => (syncedAt && (!latest || syncedAt > latest) ? syncedAt : latest),
    null,
  )
}

/** Studio refuses whoever would lock themselves out, so the button is not offered. */
export function canDisconnect(installation: Installation, approved: Installation[]): boolean {
  return approved.some(
    (other) => other.isMine && other.installationId !== installation.installationId,
  )
}

export function connectedState(installation: Installation, now = new Date()): InstallationState {
  const { syncedAt, uninstalledAt, members, repositories, watched } = installation
  if (uninstalledAt) {
    return {
      state: 'broken',
      tone: 'warning',
      text: `Uninstalled on GitHub ${formatAge(uninstalledAt, now)} ago · nothing in it is reviewed`,
    }
  }
  if (!syncedAt || members + repositories === 0) {
    return {
      state: 'progress',
      tone: 'neutral',
      text: 'Approved. Its people and repositories appear once one of them signs in',
    }
  }
  if (now.getTime() - syncedAt.getTime() > STALE_AFTER_MS) {
    return {
      state: 'broken',
      tone: 'warning',
      text: `GitHub last listed it ${formatAge(syncedAt, now)} ago; the App may be uninstalled`,
    }
  }
  return {
    state: 'closed',
    tone: 'neutral',
    text: `Connected · ${watched.toLocaleString()} of ${countOf(repositories, 'repository', 'repositories')} watched · ${countOf(members, 'member')}`,
  }
}

export function waitingState(installation: Installation, now = new Date()): InstallationState {
  const { installedBy, requestedAt } = installation
  const since = requestedAt ? ` ${formatAge(requestedAt, now)}` : ''
  const who = installedBy ? ` · installed by @${installedBy}` : ''
  return { state: 'open', tone: 'warning', text: `Waiting${since}${who}` }
}
