import { afterEach, expect, spyOn, test } from 'bun:test'
import type { RealtimeCaller } from '@code-whiskers/studio-api'
import * as service from '@code-whiskers/studio-service'
import handler from './handler'
import type { RealtimeContext } from './types'

type FakePeer = {
  id: string
  context: RealtimeContext
  send(text: string): void
  close(code: number, reason: string): void
}
type Hooks = Record<'open' | 'close', (peer: FakePeer) => void>

// SAFETY: the handler reads nothing of its event, and the hooks no more of a peer than the fake has.
const { crossws: hooks } = (await handler({} as never)) as unknown as { crossws: Hooks }

const open = new Set<FakePeer>()
afterEach(() => open.forEach(hooks.close))

/** A socket that was let in, or turned away, and all it was told: messages, then how it closed. */
function connect(id: string, caller: RealtimeContext['caller']) {
  const told: unknown[] = []
  const peer: FakePeer = {
    id,
    context: { caller },
    send: (text) => told.push(JSON.parse(text)),
    close: (...end) => {
      told.push(end)
      open.delete(peer)
      hooks.close(peer)
    },
  }
  open.add(peer)
  hooks.open(peer)
  return told
}

const signedIn = (sessionId: string): RealtimeCaller => ({
  sessionId,
  userId: 'juan',
  expiresAt: new Date(Date.now() + 60_000),
})

test('a socket closes with its session, says why, and hears nothing after that', () => {
  const laptop = connect('laptop', signedIn('laptop'))
  const phone = connect('phone', signedIn('phone'))
  service.endSocketsOf('phone')
  service.endSocketsOf('phone')
  service.realtimeBus.publish(['alerts'])
  expect(phone).toEqual([{ type: 'ready' }, [4001, 'signed-out']])
  expect(laptop).toEqual([{ type: 'ready' }, { type: 'invalidate', topics: ['alerts'] }])
})

test('who may not listen is told which of the two it is, on the way in and later', () => {
  expect(connect('stranger', 'signed-out')).toEqual([[4001, 'signed-out']])
  expect(connect('newcomer', 'no-access')).toEqual([[4003, 'no-access']])

  const held = spyOn(service, 'holdSocket')
  const laptop = connect('laptop', signedIn('laptop'))
  held.mock.lastCall?.[0].end('no-access')
  held.mockRestore()
  expect(laptop).toEqual([{ type: 'ready' }, [4003, 'no-access']])
})
