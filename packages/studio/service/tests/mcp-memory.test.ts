import { beforeEach, describe, expect, test } from 'bun:test'
import { memoryNote } from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { realtimeBus } from '../src/realtime'
import { callTool, LOOP_KEY, seedCheckout } from './shared/mcp-client'

const REPO = 'acme-labs/checkout'

const notes = (count: number, paths: string[], body = 'Note') =>
  Array.from({ length: count }, (_, index) => ({
    installationId: 1,
    repositoryId: 10,
    kind: 'context' as const,
    body: `${body} ${index}`,
    paths,
    source: 'human' as const,
  }))

const search = async (args: Record<string, unknown> = {}) =>
  (await callTool('memory_search', { repo: REPO, ...args })).json()

/** What open consoles would hear while `run` happens. */
async function heard(run: () => Promise<unknown>): Promise<string[]> {
  const topics: string[] = []
  const stop = realtimeBus.subscribe((published) => topics.push(...published))
  await run()
  stop()
  return topics
}

beforeEach(seedCheckout)

describe('memory over MCP', () => {
  test('memory_search says how many notes apply and that it left some out', async () => {
    await db.insert(memoryNote).values([...notes(32, ['src/**']), ...notes(4, ['jobs/**'], 'Job')])
    const all = await search()
    expect(all).toMatchObject({ total: 36, truncated: true })
    expect(all.notes).toHaveLength(30)
    const narrowed = await search({ paths: ['jobs/nightly.ts'] })
    expect(narrowed).toMatchObject({ total: 4, truncated: false })
    expect(narrowed.notes[0]).toMatchObject({ kind: 'context', paths: ['jobs/**'] })
  })

  test('exactly as many notes as fit are not called cut', async () => {
    await db.insert(memoryNote).values(notes(30, []))
    const all = await search()
    expect(all).toMatchObject({ total: 30, truncated: false })
    expect(all.notes).toHaveLength(30)
  })

  test('the words of the query decide which notes make the cut', async () => {
    const popular = notes(40, []).map((note) => ({ ...note, uses: 9 }))
    await db.insert(memoryNote).values([...popular, ...notes(1, [], 'Refunds hit the ledger')])
    expect((await search()).notes.map((note: { body: string }) => note.body)).not.toContain(
      'Refunds hit the ledger 0',
    )
    expect((await search({ query: 'refund ledger' })).notes[0].body).toBe(
      'Refunds hit the ledger 0',
    )
  })

  test('a note an agent writes reaches open consoles at once', async () => {
    const body = 'jobs/ runs on a cron, never inside a request.'
    const topics = await heard(() => callTool('memory_write', { repo: REPO, body }))
    expect(topics).toEqual(['memory'])
    expect((await search()).notes[0].body).toBe(body)
  })

  test.each([
    ['memory_search', {}],
    ['memory_write', { body: 'jobs/ runs on a cron.' }],
  ])('%s in a repository nobody knows says what else that may mean', async (tool, more) => {
    const { text, isError } = await callTool(tool, { repo: 'acme-labs/basket', ...more })
    expect(isError).toBe(true)
    expect(text).toBe(
      "No access to acme-labs/basket: the key's owner is not in the installation that has it, it has another name on GitHub now, or it is new there and the console has not synced since (Settings → GitHub).",
    )
  })

  test('a refused note changes nothing and says nothing', async () => {
    const note = { repo: REPO, body: 'Nobody asked for this.' }
    const topics = await heard(async () => {
      const readOnly = await callTool('memory_write', note, { ...LOOP_KEY, scope: 'read' })
      expect(readOnly).toMatchObject({ isError: true })
      const stranger = await callTool('memory_write', note, { ...LOOP_KEY, userId: 'eve' })
      expect(stranger).toMatchObject({ isError: true })
    })
    expect(topics).toEqual([])
    expect((await search()).total).toBe(0)
  })
})
