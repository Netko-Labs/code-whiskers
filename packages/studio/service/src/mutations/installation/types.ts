import type { installationRequest } from '@code-whiskers/studio-domain'
import type { GithubSnapshot } from '../github'

export type InstallationRequestInput = typeof installationRequest.$inferInsert

/** The part of a person's GitHub access that may be saved. */
export interface AdmittedSnapshot extends GithubSnapshot {
  /** Logins of the installations that still wait for a member; ignored ones are not among them. */
  waiting: string[]
}

/** `no-standing`: only someone who belongs to another approved installation may decide on this one. */
export type InstallationDecision = 'done' | 'unknown' | 'no-standing'
