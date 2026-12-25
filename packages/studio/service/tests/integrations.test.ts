import { afterAll, beforeEach, describe, expect, spyOn, test } from 'bun:test'
import { integration } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import {
  createIntegration,
  deleteIntegration,
  getIntegrationsForUser,
  sendTo,
  testIntegration,
  updateIntegration,
} from '../src/integrations'
import { realtimeBus } from '../src/realtime'
import { decrypt } from '../src/shared'
import {
  addDestination,
  addOrganizations,
  addRule,
  hookUrl,
  NETKO,
  ruleOf,
  startReceiver,
} from './support'

const receiver = startReceiver()
const published: string[] = []
const unsubscribe = realtimeBus.subscribe((topics) => published.push(...topics))
afterAll(async () => {
  unsubscribe()
  await receiver.stop()
})

const stored = async (id: string) => {
  const [row] = await db.select().from(integration).where(eq(integration.id, id))
  if (!row) throw new Error('the destination is gone')
  return { ...row, url: decrypt(row.urlEncrypted) }
}

beforeEach(async () => {
  await emptyTestDatabase(db)
  await addOrganizations()
  receiver.received.length = 0
  receiver.answerWith()
  published.length = 0
})

describe('a destination', () => {
  const ops = {
    installationId: NETKO,
    kind: 'slack' as const,
    name: '#ops',
    url: hookUrl('ops'),
  }

  test('is stored so that nobody reads its URL back', async () => {
    const created = await createIntegration('juan', ops)
    if (!created || typeof created === 'string') throw new Error(`refused: ${created}`)
    expect((await stored(created.id)).url).toBe(ops.url)
    const [row] = await getIntegrationsForUser('juan')
    expect(row).toMatchObject({ name: '#ops', urlHost: '203.0.113.10' })
    expect(row).not.toHaveProperty('urlEncrypted')
    expect(JSON.stringify(row)).not.toContain('/ops')
    expect(published).toEqual(['alerts'])
  })

  test('says whether its URL can still be read, until it is entered again', async () => {
    const id = await addDestination('ops')
    const isReadable = async () => (await getIntegrationsForUser('juan'))[0]?.isReadable
    expect(await isReadable()).toBe(true)

    await db
      .update(integration)
      .set({ urlEncrypted: [16, 16, 40].map((bytes) => 'a7'.repeat(bytes)).join(':') })
      .where(eq(integration.id, id))
    expect(await isReadable()).toBe(false)
    expect(await testIntegration('juan', id)).toMatchObject({
      failed: 1,
      error: 'has a URL this instance can no longer read: enter it again',
    })

    await updateIntegration('juan', id, { url: hookUrl('ops') })
    expect(await isReadable()).toBe(true)
  })

  test('inside the network, or on a host that does not exist, is refused by name', async () => {
    expect(await createIntegration('juan', { ...ops, url: 'https://10.0.0.8/hook' })).toBe(
      'private',
    )
    expect(await createIntegration('juan', { ...ops, url: 'https://nobody.invalid/hook' })).toBe(
      'unresolved',
    )
    expect(await db.$count(integration)).toBe(0)
  })

  test('is renamed without losing its URL or the rules that name it', async () => {
    const id = await addDestination('ops')
    const rule = await addRule({ notifyAll: false, destinationIds: [id] })
    await db.update(integration).set({ lastError: 'answered 503' }).where(eq(integration.id, id))
    expect(await updateIntegration('juan', id, { name: '#night' })).toEqual({ id })
    expect(await stored(id)).toMatchObject({
      name: '#night',
      url: hookUrl('ops'),
      lastError: 'answered 503',
    })
    expect((await ruleOf(rule)).destinationIds).toEqual([id])
    expect(published).toEqual(['alerts'])
  })

  test('pointed elsewhere starts with a clean slate and the same rules', async () => {
    const id = await addDestination('ops')
    const rule = await addRule({ notifyAll: false, destinationIds: [id] })
    await db
      .update(integration)
      .set({ lastError: 'answered 404: no_service', lastDeliveredAt: new Date() })
      .where(eq(integration.id, id))
    await updateIntegration('juan', id, { url: hookUrl('rotated') })
    expect(await stored(id)).toMatchObject({
      name: 'ops',
      url: hookUrl('rotated'),
      urlHost: '203.0.113.10',
      lastError: null,
      lastDeliveredAt: null,
    })
    expect((await ruleOf(rule)).destinationIds).toEqual([id])
    expect(await updateIntegration('juan', id, { url: 'https://127.0.0.1/x' })).toBe('private')
    expect((await stored(id)).url).toBe(hookUrl('rotated'))
  })

  test('is out of reach for people outside its organization', async () => {
    const id = await addDestination('ops')
    expect(await updateIntegration('ana', id, { name: 'mine' })).toBeNull()
    expect(await deleteIntegration('ana', id)).toBe(false)
    expect(await testIntegration('ana', id)).toBeNull()
    expect(await getIntegrationsForUser('ana')).toEqual([])
    expect(await stored(id)).toMatchObject({ name: 'ops' })
  })

  test('that goes leaves the rules that named it, without it', async () => {
    const id = await addDestination('ops')
    const night = await addDestination('night')
    const rule = await addRule({ notifyAll: false, destinationIds: [id, night] })
    expect(await deleteIntegration('juan', id)).toBe(true)
    expect((await ruleOf(rule)).destinationIds).toEqual([night])
    expect(published).toEqual(['alerts'])
  })

  test('a test says what the service said, once, and leaves it on the destination', async () => {
    const id = await addDestination('ops')
    receiver.answerWith(() => new Response('no_service', { status: 404 }))
    expect(await testIntegration('juan', id)).toEqual({
      delivered: 0,
      failed: 1,
      error: 'answered 404: no_service',
    })
    expect(await stored(id)).toMatchObject({ lastError: 'answered 404: no_service' })
    receiver.answerWith(() => new Response(null, { status: 503 }))
    await testIntegration('juan', id)
    expect(receiver.received).toHaveLength(2)

    expect(await testIntegration('juan', id)).toMatchObject({ delivered: 1, error: null })
    expect(await stored(id)).toMatchObject({ lastError: null })
  })
})

describe('sending while the database does not answer', () => {
  const notice = { title: 'New issue in shop', text: 'x is null' }
  const lost = () => {
    throw new Error('connection lost')
  }

  test('costs a try, not the alert', async () => {
    const id = await addDestination('ops')
    const reads = spyOn(db, 'select').mockImplementationOnce(lost)
    const outcome = await sendTo(id, notice, { wait: async () => undefined })
    reads.mockRestore()
    expect(outcome).toEqual({ isDelivered: true, attempts: 2, error: null })
  })

  test('never turns what arrived into a failure', async () => {
    const id = await addDestination('ops')
    const writes = spyOn(db, 'update').mockImplementationOnce(lost)
    const outcome = await sendTo(id, notice)
    writes.mockRestore()
    expect(outcome).toEqual({ isDelivered: true, attempts: 1, error: null })
    expect(receiver.received).toHaveLength(1)
  })
})
