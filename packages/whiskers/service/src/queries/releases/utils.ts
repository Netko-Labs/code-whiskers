import { pairKey } from '../../releases'
import type { Cursor } from '../tracker/types'
import { decodeCursor } from '../tracker/utils'
import type { DeploySummary, ReleaseCurrents, ReleaseEnvironment } from './types'

/**
 * Every environment a release reached, by events or by deploy, each with its newest deploy and
 * whether the release is what that environment runs now. Current ones first.
 */
export function releaseEnvironmentsOf(
  release: { id: string; projectId: string },
  eventEnvironments: string[],
  deploys: DeploySummary[],
  currents: ReleaseCurrents['byEnvironment'],
): ReleaseEnvironment[] {
  const deployedAt = new Map<string, Date>()
  for (const deploy of deploys) {
    const seen = deployedAt.get(deploy.environment)
    if (!seen || deploy.deployedAt > seen) deployedAt.set(deploy.environment, deploy.deployedAt)
  }
  const names = [...new Set([...deployedAt.keys(), ...eventEnvironments])]
  return names
    .map((name) => ({
      name,
      isCurrent: currents.get(pairKey(release.projectId, name))?.releaseId === release.id,
      deployedAt: deployedAt.get(name) ?? null,
    }))
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || a.name.localeCompare(b.name))
}

const isDateValue = (value: Cursor['value']): boolean => {
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.toISOString() === value
}

/** `undefined` when none was sent, `null` when it does not belong to a list of this kind. */
export function cursorOf(
  token: string | undefined,
  kind: 'date' | 'count',
): Cursor | undefined | null {
  if (!token) return undefined
  const cursor = decodeCursor(token)
  if (!cursor) return null
  const isOurs = kind === 'date' ? isDateValue(cursor.value) : Number.isSafeInteger(cursor.value)
  return isOurs ? cursor : null
}
