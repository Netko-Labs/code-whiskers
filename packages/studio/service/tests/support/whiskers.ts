import { afterAll, beforeEach } from 'bun:test'
import { studioEnvConfig } from '@code-whiskers/studio-config'

/**
 * Whiskers can be asked while this file's tests run, and no longer: what another file decides about
 * a finding would be told to a worker nobody plays, and once more seconds later, in anybody's test.
 */
export function connectWhiskers(): void {
  const { internalToken } = studioEnvConfig.whiskers
  beforeEach(() => {
    studioEnvConfig.whiskers.internalToken = 'internal-test-token'
  })
  afterAll(() => {
    studioEnvConfig.whiskers.internalToken = internalToken
  })
}
