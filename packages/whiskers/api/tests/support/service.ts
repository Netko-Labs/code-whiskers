import { mock } from 'bun:test'
import type * as Service from '@code-whiskers/whiskers-service'

let realService: typeof Service | undefined

/** Goes before the routes are imported; what it does not name stays the real service. */
export async function fakeService(
  fakes: Partial<Record<keyof typeof Service, unknown>>,
): Promise<void> {
  // A copy: Bun changes the module itself, for the rest of the process.
  realService ??= { ...(await import('@code-whiskers/whiskers-service')) }
  mock.module('@code-whiskers/whiskers-service', () => ({ ...realService, ...fakes }))
}
