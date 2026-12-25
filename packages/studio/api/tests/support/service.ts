import { mock } from 'bun:test'
import type * as Service from '@code-whiskers/studio-service'

let realService: typeof Service | undefined

/**
 * Goes before the routes are imported; what it does not name stays the real service. That one is
 * loaded here and not above, because it opens the database that `setup/database` starts.
 */
export async function fakeService(
  fakes: Partial<Record<keyof typeof Service, unknown>>,
): Promise<void> {
  // A copy: Bun changes the module itself, for whatever asks for it next.
  realService ??= { ...(await import('@code-whiskers/studio-service')) }
  mock.module('@code-whiskers/studio-service', () => ({ ...realService, ...fakes }))
}

/** The `auth` of a console that whoever `caller` names at the time is signed in to. */
export const signedInAs = (caller: () => { id: string } | null) => ({
  api: {
    getSession: async () => {
      const user = caller()
      return (
        user && { user, session: { id: `of-${user.id}`, expiresAt: '2030-01-01T00:00:00.000Z' } }
      )
    },
  },
})

/** A `realtimeBus` that notes what it is told, and that nobody listens to. */
export const busInto = (published: string[][]) => ({
  publish: (topics: string[]) => published.push(topics),
  subscribe: () => () => {},
})
