import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { createHmac } from 'node:crypto'
import { organizationMember, session, user } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import { auth } from '../src/auth'
import { decideInstallation, saveGithubSnapshot } from '../src/mutations'
import { whoHasInstanceAccess } from '../src/queries'
import { holdSocket, recheckSockets, startSocketRecheck } from '../src/realtime'
import { eventually } from './support'
import { NETKO, PERSONAL, signsIn } from './support/installed'

const NOTHING = { organizations: [], repositories: [], installed: [], unreadInstallationIds: [] }

const { authCookies, baseURL, internalAdapter, secret } = await auth.$context

/** Lets go of every socket and stops every loop a test left behind. */
const cleanUp = new Set<() => void>()

type Tab = { cookie: string; sessionId: string; ends: string[] }

/** Another tab of the browser that holds this session. */
function openTab({ cookie, sessionId, userId }: Omit<Tab, 'ends'> & { userId: string }): Tab {
  const ends: string[] = []
  const letGo = holdSocket({
    sessionId,
    userId,
    end: (why) => {
      ends.push(why)
      letGo()
    },
  })
  cleanUp.add(letGo)
  return { cookie, sessionId, ends }
}

/** Another browser that this person signed in with. */
async function browserOf(userId: string) {
  const { id, token } = await internalAdapter.createSession(userId)
  const signature = createHmac('sha256', secret).update(token).digest('base64')
  const cookie = `${authCookies.sessionToken.name}=${encodeURIComponent(`${token}.${signature}`)}`
  return { cookie, sessionId: id, userId }
}

const tabOf = async (userId: string) => openTab(await browserOf(userId))

async function press(path: string, { cookie }: Tab): Promise<void> {
  const headers = { cookie, origin: baseURL, 'content-type': 'application/json' }
  const request = new Request(`${baseURL}${path}`, { method: 'POST', headers, body: '{}' })
  expect((await auth.handler(request)).status).toBe(200)
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await signsIn('juan', NETKO)
  await signsIn('ana', NETKO)
})

afterEach(() => {
  for (const undo of cleanUp) undo()
  cleanUp.clear()
})

describe('a session that ends', () => {
  test('elsewhere: every other browser of that person stops hearing at once', async () => {
    const browser = await browserOf('juan')
    const [here, besides] = [openTab(browser), openTab(browser)]
    const [phone, office, ana] = [await tabOf('juan'), await tabOf('juan'), await tabOf('ana')]
    await press('/revoke-other-sessions', here)
    expect([phone.ends, office.ends]).toEqual([['signed-out'], ['signed-out']])
    expect([here.ends, besides.ends, ana.ends]).toEqual([[], [], []])
  })

  test('by signing out: every tab of that browser, and no other browser', async () => {
    const browser = await browserOf('juan')
    const [here, besides, phone] = [openTab(browser), openTab(browser), await tabOf('juan')]
    await press('/sign-out', here)
    expect([here.ends, besides.ends, phone.ends]).toEqual([['signed-out'], ['signed-out'], []])
  })
})

describe('a way in that is lost', () => {
  beforeEach(() => {
    cleanUp.add(startSocketRecheck())
  })

  test('with GitHub’s word: at once, and only for whoever lost it', async () => {
    const [phone, office, juan] = [await tabOf('ana'), await tabOf('ana'), await tabOf('juan')]
    await saveGithubSnapshot('ana', NOTHING)
    await eventually(() => {
      expect([phone.ends, office.ends]).toEqual([['no-access'], ['no-access']])
    })
    expect(juan.ends).toEqual([])
  })

  test('with an approval taken back: whoever has another way in stays', async () => {
    await signsIn('juan', NETKO, PERSONAL)
    await decideInstallation('juan', PERSONAL.id, true)
    await signsIn('juan', NETKO, PERSONAL)
    const [ana, juan] = [await tabOf('ana'), await tabOf('juan')]
    expect(await decideInstallation('juan', NETKO.id, false)).toBe('done')
    await eventually(() => expect(ana.ends).toEqual(['no-access']))
    expect(juan.ends).toEqual([])
  })

  test('with the first account somebody connects: those who only looked around', async () => {
    await emptyTestDatabase(db)
    await db
      .insert(user)
      .values(['juan', 'visitor'].map((id) => ({ id, name: id, email: `${id}@netko.test` })))
    const [juan, visitor] = [await tabOf('juan'), await tabOf('visitor')]
    await recheckSockets()
    expect([juan.ends, visitor.ends]).toEqual([[], []])
    await signsIn('juan', NETKO)
    await eventually(() => expect(visitor.ends).toEqual(['no-access']))
    expect(juan.ends).toEqual([])
  })

  test('and never whoever connects it, when that lands in the middle of the question', async () => {
    await emptyTestDatabase(db)
    await db.insert(user).values({ id: 'juan', name: 'juan', email: 'juan@netko.test' })
    const send = db.$client.unsafe.bind(db.$client)
    const sent = spyOn(db.$client, 'unsafe').mockImplementationOnce(
      (statement, values) =>
        ({
          values: async () => {
            const rows = await send(statement, values).values()
            await signsIn('juan', NETKO)
            return rows
          },
        }) as never,
    )
    try {
      expect(await whoHasInstanceAccess(['juan'])).toEqual(new Set(['juan']))
    } finally {
      sent.mockRestore()
    }
  })
})

describe('what nobody announced', () => {
  test('is noticed with the next round', async () => {
    const [gone, outside, juan] = [await tabOf('juan'), await tabOf('ana'), await tabOf('juan')]
    await db.delete(session).where(eq(session.id, gone.sessionId))
    await db.delete(organizationMember).where(eq(organizationMember.userId, 'ana'))
    cleanUp.add(startSocketRecheck(1))
    await eventually(() => {
      expect([gone.ends, outside.ends]).toEqual([['signed-out'], ['no-access']])
    })
    expect(juan.ends).toEqual([])
  })

  test('is a question for all of them at once, and none while nobody listens', async () => {
    const asked = spyOn(db.$client, 'unsafe')
    try {
      await recheckSockets()
      expect(asked).not.toHaveBeenCalled()
      for (let at = 0; at < 100; at += 1) await tabOf(at % 2 ? 'juan' : 'ana')
      asked.mockClear()
      await recheckSockets()
      expect(asked).toHaveBeenCalledTimes(2)
    } finally {
      asked.mockRestore()
    }
  })

  test('is never made up by a database that does not answer', async () => {
    const juan = await tabOf('juan')
    const away = spyOn(db.$client, 'unsafe').mockImplementation(() => {
      throw new Error('the database is away')
    })
    try {
      await expect(recheckSockets()).rejects.toThrow('Failed query')
    } finally {
      away.mockRestore()
    }
    expect(juan.ends).toEqual([])
    await recheckSockets()
    expect(juan.ends).toEqual([])
  })
})
