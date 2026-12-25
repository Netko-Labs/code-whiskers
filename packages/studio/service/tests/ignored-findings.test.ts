import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import {
  type FindingDismissBody,
  memoryActivity,
  memoryNote,
  organization,
  organizationMember,
  repository,
  triageState,
  user,
} from '@code-whiskers/studio-domain'
import { db } from '@code-whiskers/studio-repository'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { eq } from 'drizzle-orm'
import {
  deleteMemoryNote,
  dismissFinding,
  recordTriageDecision,
  undoMemoryActivity,
  updateMemoryNote,
} from '../src/mutations'
import { realtimeBus } from '../src/realtime'
import { connectWhiskers } from './support'

const FILE = 'src/cart.ts'
const TITLE = 'Totals: the last item is skipped'
const FINDING = {
  scope: 'netko/api',
  itemKind: 'finding' as const,
  itemRef: `${FILE}:${TITLE}`,
}
const IGNORED = {
  repo: 'Netko/API',
  file: FILE,
  title: TITLE,
  note: 'ignored on GitHub by @ana: it is a header',
  learn: {
    body: `${TITLE} — it is a header`,
    sourceUrl: 'https://github.com/netko/api/pull/41#discussion_r7',
    actor: 'ana',
  },
}

let told: unknown[]

const settled = () => new Promise((resolve) => setTimeout(resolve, 5))

/** What whiskers was told since the last look; each is a finding whose checks it corrects. */
async function heard(): Promise<unknown[]> {
  await settled()
  return told.splice(0)
}

async function ignore(over: Partial<FindingDismissBody> = {}): Promise<string> {
  const dismissal = await dismissFinding({ ...IGNORED, ...over })
  if (!dismissal || dismissal === 'brought-back' || !dismissal.noteId) throw new Error('no note')
  return dismissal.noteId
}

const decide = (status: 'open' | 'dismissed') =>
  recordTriageDecision('juan', { ...FINDING, status })

async function standing() {
  const [finding] = await db.select().from(triageState)
  const notes = await db.select().from(memoryNote)
  return { finding: finding?.status, notes: notes.map(({ status }) => status) }
}

const history = async () => {
  const rows = await db.select().from(memoryActivity).orderBy(memoryActivity.createdAt)
  return rows.map(({ action, actorUserId, actorLabel }) => [action, actorUserId ?? actorLabel])
}

connectWhiskers()
beforeEach(async () => {
  told = []
  spyOn(globalThis, 'fetch').mockImplementation((async (_url: URL, init: RequestInit) => {
    told.push(JSON.parse(String(init.body)))
    return Response.json({ ok: true })
  }) as unknown as typeof fetch)
  await emptyTestDatabase(db)
  await db.insert(user).values({ id: 'juan', name: 'juan', email: 'juan@netko.test' })
  await db
    .insert(organization)
    .values({ installationId: 1, login: 'netko', accountType: 'Organization' })
  await db.insert(organizationMember).values({ installationId: 1, userId: 'juan' })
  await db.insert(repository).values({ id: 10, installationId: 1, owner: 'netko', name: 'api' })
})
afterEach(() => mock.restore())

describe('ignoring a finding on GitHub', () => {
  test('dismisses it and leaves one note about its file, however often it is said', async () => {
    const id = await ignore()
    expect(await ignore({ note: 'ignored on GitHub by @ben' })).toBe(id)
    expect(await standing()).toEqual({ finding: 'dismissed', notes: ['active'] })
    const [note] = await db.select().from(memoryNote)
    expect(note).toMatchObject({
      id,
      repositoryId: 10,
      kind: 'dont_flag',
      body: IGNORED.learn.body,
      paths: [FILE],
      source: 'review',
      sourceUrl: IGNORED.learn.sourceUrl,
      authorLabel: 'ana',
    })
  })

  test('keeps the decision and the note, or neither', async () => {
    const unstorable = { ...IGNORED.learn, body: 'a \u0000 no text column takes' }
    await expect(dismissFinding({ ...IGNORED, learn: unstorable })).rejects.toThrow()
    await settled()
    expect(await standing()).toEqual({ finding: undefined, notes: [] })
  })

  test('is only a decision for a worker that sends the note on its own', async () => {
    const { learn: _, ...decision } = IGNORED
    expect(await dismissFinding(decision)).toEqual({ noteId: null })
    expect(await standing()).toEqual({ finding: 'dismissed', notes: [] })
    await ignore()
    expect(await standing()).toEqual({ finding: 'dismissed', notes: ['active'] })
  })

  test('in a repository studio does not know is refused', async () => {
    expect(await dismissFinding({ ...IGNORED, repo: 'netko/unknown' })).toBeNull()
  })
})

test('bringing the finding back retires its note, and the undo of that restores it', async () => {
  await ignore()
  expect(await decide('open')).toBe(true)
  expect(await standing()).toEqual({ finding: 'open', notes: ['retired'] })
  expect(await decide('dismissed')).toBe(true)
  expect(await standing()).toEqual({ finding: 'dismissed', notes: ['active'] })
  expect(await history()).toEqual([
    ['created', 'ana'],
    ['retired', 'juan'],
    ['restored', 'juan'],
  ])
})

test('ignoring it again after somebody brought it back wakes the same note', async () => {
  const id = await ignore()
  await decide('open')
  expect(await ignore({ saidAt: new Date(Date.now() + 1_000) })).toBe(id)
  expect(await standing()).toEqual({ finding: 'dismissed', notes: ['active'] })
})

test('an `ignore` that arrives after somebody brought the finding back changes nothing', async () => {
  const saidAt = new Date()
  await ignore({ saidAt })
  await decide('open')
  expect(await dismissFinding({ ...IGNORED, saidAt })).toBe('brought-back')
  expect(await standing()).toEqual({ finding: 'open', notes: ['retired'] })
  expect(await history()).toHaveLength(2)
})

describe('a reason somebody gives later', () => {
  const because = (reason: string, actor = 'ben') => {
    const sourceUrl = `https://github.com/netko/api/pull/42#discussion_r${reason.length}`
    return ignore({
      learn: { body: reason ? `${TITLE} — ${reason}` : TITLE, sourceUrl, actor },
    })
  }
  const kept = async () => {
    const notes = await db.select().from(memoryNote)
    return notes.map(({ body, status, sourceUrl }) => [body, status, sourceUrl?.split('#')[1]])
  }

  test('is what the note says from then on, and one who gives none takes nothing away', async () => {
    const id = await because('')
    expect(await because('it is a header')).toBe(id)
    await because('')
    expect(await kept()).toEqual([[`${TITLE} — it is a header`, 'active', 'discussion_r14']])

    await decide('open')
    await because('the sum has its own test')
    expect(await kept()).toEqual([
      [`${TITLE} — the sum has its own test`, 'active', 'discussion_r24'],
    ])
    expect(await history()).toEqual([
      ['created', 'ben'],
      ['edited', 'ben'],
      ['retired', 'juan'],
      ['restored', 'ben'],
    ])
  })

  test('leaves a note alone that a person put in their own words', async () => {
    const id = await ignore()
    const theirs = 'The first line of a cart is its header.'
    await updateMemoryNote('juan', id, { body: theirs })
    await because('the sum has its own test')
    expect(await kept()).toEqual([[theirs, 'active', 'discussion_r7']])
  })

  test('can be taken back in Memory like any other change', async () => {
    await because('it is a header', 'ana')
    await because('the sum has its own test')
    const [edit] = await db.select().from(memoryActivity).where(eq(memoryActivity.action, 'edited'))
    expect(await undoMemoryActivity('juan', edit?.id ?? '')).toMatchObject({ outcome: 'done' })
    expect(await kept()).toEqual([[`${TITLE} — it is a header`, 'active', 'discussion_r14']])
    expect((await standing()).finding).toBe('dismissed')
  })
})

describe('taking the note out of memory', () => {
  const undoOf = async (action: 'created' | 'retired' | 'deleted') => {
    const [entry] = await db.select().from(memoryActivity).where(eq(memoryActivity.action, action))
    return await undoMemoryActivity('juan', entry?.id ?? '')
  }
  const OpenAgain = { repo: 'netko/api', file: FILE, title: TITLE }

  test.each(['retired', 'deleted'] as const)('%s, it brings the finding back', async (how) => {
    const id = await ignore()
    const change =
      how === 'retired'
        ? await updateMemoryNote('juan', id, { status: 'retired' })
        : await deleteMemoryNote('juan', id)
    expect(change?.findings).toEqual({ status: 'open', count: 1 })
    expect((await standing()).finding).toBe('open')
    expect(await heard()).toEqual([OpenAgain])

    expect(await undoOf(how)).toEqual({
      outcome: 'done',
      findings: { status: 'dismissed', count: 1 },
    })
    expect(await standing()).toEqual({ finding: 'dismissed', notes: ['active'] })
    expect(await heard()).toEqual([OpenAgain])
  })

  test('by undoing that it was learned, it does too', async () => {
    await ignore()
    expect(await undoOf('created')).toEqual({
      outcome: 'done',
      findings: { status: 'open', count: 1 },
    })
    expect((await standing()).finding).toBe('open')
    expect(await heard()).toEqual([OpenAgain])
  })

  test('is a decision like any other for every open console, and an edit is none', async () => {
    const id = await ignore()
    const topics: string[][] = []
    const stop = realtimeBus.subscribe((published) => topics.push(published))
    await updateMemoryNote('juan', id, { body: 'The first item is the header.' })
    await updateMemoryNote('juan', id, { status: 'retired' })
    stop()
    expect(topics).toEqual([['reviews', 'triage']])
  })

  test('is not what an edit does', async () => {
    const id = await ignore()
    const edit = await updateMemoryNote('juan', id, { body: 'The first item is the header.' })
    expect(edit?.findings).toBeNull()
    expect(await standing()).toEqual({ finding: 'dismissed', notes: ['active'] })
    expect(await heard()).toEqual([])
  })

  test.each([
    ['deleted', 'note-gone', []],
    ['retired', 'done', ['retired']],
  ] as const)('%s, an older edit taken back leaves the finding open', async (how, undo, notes) => {
    const id = await ignore()
    const edit = await updateMemoryNote('juan', id, { body: 'The first item is the header.' })
    if (how === 'deleted') await deleteMemoryNote('juan', id)
    else await decide('open')
    expect(await undoMemoryActivity('juan', edit?.activityId ?? '')).toEqual({
      outcome: undo,
      findings: null,
    })
    expect(await standing()).toEqual({ finding: 'open', notes: [...notes] })
  })

  test('and ignoring the finding once more leaves a new note when the old one is gone', async () => {
    const id = await ignore()
    await deleteMemoryNote('juan', id)
    expect(await ignore()).not.toBe(id)
    expect(await standing()).toEqual({ finding: 'dismissed', notes: ['active'] })
  })
})

test('one person on each side at the same moment end up with the same answer', async () => {
  for (let round = 0; round < 5; round++) {
    const id = await ignore()
    const answers = await Promise.all([
      decide('open'),
      updateMemoryNote('juan', id, { status: 'retired' }),
    ])
    expect(answers[0]).toBe(true)
    expect(await standing()).toEqual({ finding: 'open', notes: ['retired'] })
  }
})
