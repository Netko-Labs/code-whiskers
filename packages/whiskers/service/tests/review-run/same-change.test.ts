import { beforeEach, describe, expect, test } from 'bun:test'
import { receivePullRequest } from '../../src/review'
import { LOOP_HEADLINE } from '../../src/review/render'
import {
  addition,
  ago,
  allDone,
  allReviews,
  change,
  checkOf,
  eventOf,
  type FakePull,
  filesShown,
  found,
  github,
  heard,
  last,
  model,
  openNow,
  pushed,
  readWith,
  rebased,
  retargeted,
  said,
  sha,
  studio,
  suggested,
  until,
  useFakeWorld,
} from './support'

useFakeWorld()

describe('a stack whose lowest layer is merged', () => {
  const names = ['one', 'two', 'three', 'four'] as const
  let layers: FakePull[] = []
  /** Two files of its own, the first of them changed at this line. */
  const filesOf = (name: string, at = 10) => `${addition(name, at)}${addition(`${name}-too`, 10)}`

  /** Each layer has a suggestion in its first file. */
  beforeEach(async () => {
    layers = []
    for (const [at, name] of names.entries()) {
      const layer = {
        number: 101 + at,
        head: sha('abcd'[at] ?? ''),
        base: at === 0 ? 'main' : `change-${100 + at}`,
        diff: filesOf(name),
        stack: { number: 119, position: at + 1, base: 'main', joinedAt: ago(3_600) },
      }
      layers.push(await readWith(layer, suggested(name, 10)))
    }
  })

  test('has the others approved where GitHub pushed them, and no model is asked', async () => {
    const [lowest, next, ...above] = layers
    if (!lowest || !next) throw new Error('no layers')
    expect(model.prompts).toHaveLength(4)

    await heard(change(lowest, { state: 'closed', isMerged: true }), 'closed')
    // GitHub shows what was merged from below it as well, until it has pushed it seconds later.
    change(next, { base: 'main', diff: `${filesOf('one')}${filesOf('two')}` })
    await receivePullRequest(eventOf(next, 'edited'), 'whole_diff')
    await until('its review to begin', async () => (await last())?.status === 'running')
    await Bun.sleep(100)
    await rebased(next, 'e', filesOf('two'))
    for (const [at, layer] of above.entries()) {
      await rebased(layer, 'fg'[at] ?? '')
    }
    await allDone()

    expect(model.prompts).toHaveLength(4)
    expect(model.questions).toEqual([])
    const rows = await allReviews()
    for (const [at, layer] of [next, ...above].entries()) {
      const before = 'bcd'[at] ?? ''
      const row = rows.findLast(({ prNumber }) => prNumber === layer.number)
      expect(row).toMatchObject({ headSha: layer.head, verdict: 'approve', round: 1, model: null })
      expect(row?.summary).toBe(
        `The same change as in ${before.repeat(7)}, so it was not read again; that review still stands.`,
      )
      expect(checkOf(layer.head)).toMatchObject({
        conclusion: 'success',
        output: {
          title: `${LOOP_HEADLINE.mergeable} — round 1 · 1 low · the same change as in ${before.repeat(7)}`,
        },
      })
      expect(said(layer)).toEqual([`DISMISSED ${before}`, `APPROVED ${layer.head[0]}`])
    }
    const ofNext = rows.filter(({ prNumber }) => prNumber === next.number)
    expect(ofNext.map(({ status }) => status)).toEqual(['completed', 'superseded', 'completed'])
    expect(await openNow()).toEqual(['low src/four.ts:10'])
  })

  test('has one file read again, in the one layer whose file somebody else changed too', async () => {
    const [lowest, ...above] = layers
    if (!lowest) throw new Error('no layers')
    await heard(change(lowest, { state: 'closed', isMerged: true }), 'closed')
    model.findings = [suggested('three', 14)]
    for (const [at, layer] of above.entries()) {
      if (at === 0) change(layer, { base: 'main' })
      await rebased(layer, 'efg'[at] ?? '', at === 1 ? filesOf('three', 14) : layer.diff)
    }
    await allDone()

    expect(filesShown().slice(4)).toEqual([['src/three.ts']])
    expect(model.questions).toEqual([])
    const rows = (await allReviews()).slice(4)
    const asked = rows.filter((row) => row.model !== null)
    expect(asked.map(({ prNumber, round }) => [prNumber, round])).toEqual([[103, 1]])
    expect(rows.map(({ verdict }) => verdict)).toEqual(['approve', 'approve', 'approve'])
    expect(above.map((layer) => said(layer).at(-1))).toEqual([
      'APPROVED e',
      'APPROVED f',
      'APPROVED g',
    ])
  })
})

describe('a change that was read before', () => {
  test('keeps its verdict on another base branch, where GitHub still counts the approval', async () => {
    const pull = await readWith({ diff: addition('one', 10) }, suggested('one', 10))
    await retargeted(pull)
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(await last()).toMatchObject({ baseRef: 'release', verdict: 'approve', round: 1 })
    expect((await last())?.summary).toStartWith('The same change as on the old base branch, so')
    expect(checkOf(sha('a'))?.output?.title).toEndWith('the same change as on the old base branch')
    expect(said(pull)).toEqual(['APPROVED a'])
    expect(await openNow()).toEqual(['low src/one.ts:10'])
  })

  test('is known again after one rebase and another, and then a push is read by itself', async () => {
    const pull = await readWith({ diff: addition('one', 10) })
    await rebased(pull, 'b')
    await allDone()
    await rebased(pull, 'c')
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect((await last())?.summary).toStartWith('The same change as in bbbbbbb, so')
    expect(said(pull)).toEqual(['DISMISSED a', 'DISMISSED b', 'APPROVED c'])

    github.isRewritten = false
    await pushed(change(pull, { diff: undefined }), sha('d'))
    await allDone()
    expect(model.prompts).toHaveLength(2)
    expect(await last()).toMatchObject({ round: 2, diffScope: 'delta', deltaFrom: sha('c') })
  })

  test('is not read for a lockfile that the base branch changed as well', async () => {
    const withLock = (at: number) =>
      `${addition('one', 10)}${addition('bun', at).replaceAll('src/bun.ts', 'bun.lock')}`
    const pull = await readWith({ diff: withLock(10) })
    await rebased(pull, 'b', withLock(90))
    await allDone()
    expect(filesShown()).toEqual([['src/one.ts']])
    expect((await last())?.summary).toStartWith('The same change as in aaaaaaa, so it was not read')
    expect(said(pull)).toEqual(['DISMISSED a', 'APPROVED b'])
  })

  test('is weighed again with what people decided since', async () => {
    const pull = await readWith({ diff: addition('a', 10) }, found('a', 10))
    expect(await last()).toMatchObject({ verdict: 'request_changes' })
    studio.dismiss('Money in floats in a')
    await rebased(pull, 'b')
    await allDone()
    expect([model.prompts.length, model.questions.length]).toEqual([1, 0])
    expect(await last()).toMatchObject({ verdict: 'approve', loopVerdict: 'mergeable', round: 1 })
    expect(said(pull)).toContain('APPROVED b')
  })

  test('has its blocker as it was while the files are the same, down to the last one', async () => {
    const pull = await readWith({ diff: addition('one', 10) }, found('one', 10))
    github.trees = { [sha('a')]: 'same', [sha('b')]: 'same' }
    await rebased(pull, 'b')
    await allDone()
    expect([model.prompts.length, model.questions.length]).toEqual([1, 0])
    expect(await last()).toMatchObject({ verdict: 'request_changes', model: null, round: 1 })
    expect(await openNow()).toEqual(['high src/one.ts:10'])
    expect(checkOf(sha('b'))).toMatchObject({ conclusion: 'failure' })
  })

  test('has only its blocker looked at where other code came along, which may settle it', async () => {
    const pull = await readWith({ diff: addition('one', 10) }, found('one', 10))
    await rebased(pull, 'b')
    await allDone()
    expect([model.prompts.length, model.questions.length]).toEqual([1, 1])
    expect(await last()).toMatchObject({ verdict: 'request_changes', round: 1 })
    expect((await last())?.model).not.toBeNull()
    expect(await openNow()).toEqual(['high src/one.ts:10'])
  })

  test('is passed on as well when only docs came in between', async () => {
    const pull = await readWith({ diff: addition('one', 10) })
    const docs = addition('readme', 3).replaceAll('src/readme.ts', 'README.md')
    github.changedFiles = ['README.md']
    await pushed(change(pull, { diff: `${addition('one', 10)}${docs}`, push: docs }), sha('b'))
    await allDone()
    expect(await last()).toMatchObject({ diffScope: 'docs' })
    await rebased(pull, 'c')
    await allDone()
    expect(model.prompts).toHaveLength(1)
    expect(await last()).toMatchObject({ headSha: sha('c'), verdict: 'approve', model: null })
  })
})
