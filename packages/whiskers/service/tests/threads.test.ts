import { afterEach, describe, expect, mock, test } from 'bun:test'
import { readMention } from '../src/mentions'
import { renderAgentReply } from '../src/review/agent-reply'
import { buildPrContext } from '../src/review/context'
import { isInsider } from '../src/review/github'
import {
  renderDismissedReply,
  renderLetGo,
  renderRestoredReply,
  renderRulingMarker,
} from '../src/review/render'
import { isOpenBlocker } from '../src/review/settle'
import { fetchBotThreads } from '../src/review/threads'
import { fakeGithub, httpError } from './support/github'
import { BOT, threadNode, threadsPage } from './support/threads'

const REF = { owner: 'acme', repo: 'shop', prNumber: 41 }
const PERMISSION = 'GET /repos/{owner}/{repo}/collaborators/{username}/permission'

// Each test asks about its own repository: who may write is remembered between calls.
const refFor = (repo: string) => ({ ...REF, repo })

function github(repo: string, node: Parameters<typeof threadNode>[0], writers: string[] = []) {
  const ref = refFor(repo)
  const fake = fakeGithub({
    reviewThreads: threadsPage([threadNode(node)]),
    [PERMISSION]: ({ username }: Record<string, unknown>) => ({
      permission: writers.includes(String(username)) ? 'write' : 'read',
    }),
  })
  return { fake, read: async () => (await fetchBotThreads(ref, BOT))[0] }
}

afterEach(() => {
  mock.restore()
})

describe('a blocker stays open when', () => {
  test('someone without a say gives it a thumbs-down', async () => {
    const { read } = github('stranger-reacts', { downvotedBy: ['passer-by'] })
    const thread = await read()
    expect(thread?.downvotedBy).toBeUndefined()
    expect(thread && isOpenBlocker(thread)).toBe(true)
  })

  test('the author has no access and says it is fine', async () => {
    const { read } = github('outsider-replies', {
      said: [{ by: 'newcomer', association: 'CONTRIBUTOR', body: 'This is intended.' }],
    })
    const thread = await read()
    expect(thread && isOpenBlocker(thread)).toBe(true)
    expect(thread?.remarks).toEqual([{ author: 'newcomer', body: 'This is intended.' }])
  })

  test('another bot comments, whatever GitHub says of its standing', async () => {
    const { read } = github('bot-replies', {
      said: [{ by: 'linter', kind: 'Bot', association: 'COLLABORATOR', body: 'All good here.' }],
    })
    const thread = await read()
    expect(thread && isOpenBlocker(thread)).toBe(true)
  })

  test.each([
    '@code-whiskers fix',
    '@code-whiskers review',
    '@code-whiskers why does this matter?',
    '@code-whiskers remember rule: codes have six digits',
    "Good catch, I'll fix it.",
    'Intended: the caller limits attempts.',
  ])('an insider decides nothing: %s', async (body) => {
    const { read } = github('insider-asks', {
      said: [{ by: 'mina', association: 'MEMBER', body }],
    })
    const thread = await read()
    expect(thread && isOpenBlocker(thread)).toBe(true)
    expect(thread?.remarks).toHaveLength(1)
  })

  test.each([
    ['the pull request’s outside author', 'newcomer'],
    ['another App', 'renovate[bot]'],
    ['an account GitHub does not name', null],
  ])('%s resolves the conversation', async (_, resolvedBy) => {
    const { read } = github(`resolved-by-${resolvedBy}`, { isResolved: true, resolvedBy })
    const thread = await read()
    expect(thread?.isResolved).toBe(false)
    expect(thread && isOpenBlocker(thread)).toBe(true)
  })
})

describe('a finding is answered when', () => {
  test.each([
    '@code-whiskers ignore, the caller limits attempts',
    '@code-whiskers remember dont-flag: attempt limits live in the caller',
  ])('an insider writes: %s', async (body) => {
    const { read, fake } = github('insider-answers', {
      said: [{ by: 'mina', association: 'MEMBER', body }],
    })
    const thread = await read()
    expect(thread?.replies).toHaveLength(1)
    expect(thread && isOpenBlocker(thread)).toBe(false)
    expect(fake.to(PERMISSION)).toHaveLength(0)
  })

  test('it is a suggestion, and an insider writes anything at all', async () => {
    const { read } = github('insider-on-suggestion', {
      severity: 'medium',
      said: [{ by: 'mina', association: 'MEMBER', body: 'Next week.' }],
    })
    expect((await read())?.replies).toEqual([{ author: 'mina', body: 'Next week.' }])
  })

  test('someone with write access reacts, or resolves it', async () => {
    const reacted = await github('writer-reacts', { downvotedBy: ['mina'] }, ['mina']).read()
    expect(reacted?.downvotedBy).toBe('mina')
    const resolved = await github('writer-resolves', { isResolved: true, resolvedBy: 'mina' }, [
      'mina',
    ]).read()
    expect(resolved?.isResolved).toBe(true)
  })

  test('a private member GitHub calls a contributor has write access', async () => {
    const { read } = github(
      'private-member',
      { said: [{ by: 'sho', association: 'CONTRIBUTOR', body: '@code-whiskers ignore' }] },
      ['sho'],
    )
    expect((await read())?.replies).toHaveLength(1)
  })

  test('the bot closed it for a thumbs-down, which it does without a word', async () => {
    const node = { isResolved: true, resolvedBy: `${BOT}[bot]`, downvotedBy: ['mina'] }
    const thread = await github('closed-for-downvote', node, ['mina']).read()
    expect(thread).toMatchObject({ isResolved: true, isFixed: false })
  })
})

describe('a pull request with more conversations than one answer holds', () => {
  /** `pages` answers, each with one of the bot's findings in it. */
  function paged(pages: number) {
    fakeGithub({
      reviewThreads: ({ cursor }: Record<string, unknown>) => {
        const page = Number(cursor ?? 0) + 1
        const { repository } = threadsPage([threadNode({ comment: page })])
        const { reviewThreads } = repository.pullRequest
        Object.assign(reviewThreads.pageInfo, {
          hasNextPage: page < pages,
          endCursor: String(page),
        })
        return { repository }
      },
    })
    return fetchBotThreads(REF, BOT)
  }

  test('is read to its end', async () => {
    expect(await paged(12)).toHaveLength(12)
  })

  test('is not read by half: a finding missing from the list would pass for deleted', async () => {
    await expect(paged(1_000)).rejects.toThrow('conversations')
  })
})

test('"Fixed in …" holds only while the thread stays resolved', async () => {
  const ruling = { outcome: 'fixed', reason: 'Codes have six digits now.', proof: null } as const
  const target = { owner: REF.owner, repo: REF.repo, headSha: 'abc1234def' }
  const body = renderLetGo(ruling, target, { round: 2, isClosed: true })
  expect(body).toStartWith('Fixed in abc1234. Codes have six digits now.')
  const said = [{ by: BOT, kind: 'Bot', body }]
  const closed = await github('fixed-closed', { isResolved: true, resolvedBy: BOT, said }).read()
  expect(closed).toMatchObject({ isFixed: true, isReopened: false })
  const reopened = await github('fixed-reopened', { isResolved: false, said }).read()
  expect(reopened).toMatchObject({ isFixed: false, isReopened: true })
})

test('"Fixed in …" from an older version, which said it first, proves no closing', async () => {
  const said = [{ by: BOT, kind: 'Bot', body: 'Fixed in abc1234.' }]
  const closed = await github('older-closed', { isResolved: true, resolvedBy: BOT, said }).read()
  expect(closed).toMatchObject({ isResolved: true, isFixed: true, isReopened: false })
  const refused = await github('older-refused', { isResolved: false, said }).read()
  expect(refused).toMatchObject({ isFixed: false, isReopened: false })
})

describe('the console’s word on a thread', () => {
  const bot = (body: string, at: string) => ({ by: BOT, kind: 'Bot', body, at })
  const dismissed = bot(renderDismissedReply(), '2026-12-20T11:00:00Z')
  const restored = bot(renderRestoredReply(), '2026-12-20T12:00:00Z')
  const intended = { by: 'mina', association: 'MEMBER', body: 'Intended.' }

  test('is followed while the bot closed it, and not once somebody touched it', async () => {
    const said = [dismissed]
    const closed = await github('console-closed', {
      isResolved: true,
      resolvedBy: BOT,
      said,
    }).read()
    expect(closed?.consoleClosing).toBe('closed')
    const opened = await github('console-opened', { said }).read()
    expect(opened?.consoleClosing).toBe('touched')
    const byHand = github('console-by-hand', { isResolved: true, resolvedBy: 'mina', said }, [
      'mina',
    ])
    expect((await byHand.read())?.consoleClosing).toBe('touched')
    const never = await github('console-silent', { isResolved: true, resolvedBy: BOT }).read()
    expect(never?.consoleClosing).toBeUndefined()
  })

  test('that a finding is back outweighs older answers, and gives way to newer ones', async () => {
    const before = { ...intended, at: '2026-12-20T10:30:00Z' }
    const older = await github('back-after-answer', {
      said: [before, dismissed, restored],
      downvotedBy: ['mina'],
    }).read()
    expect(older).toMatchObject({ replies: [], downvotedBy: undefined })
    expect(older && isOpenBlocker(older)).toBe(true)

    const after = { ...intended, body: '@code-whiskers ignore', at: '2026-12-20T13:00:00Z' }
    const newer = await github('answered-again', { said: [dismissed, restored, after] }).read()
    expect(newer && isOpenBlocker(newer)).toBe(false)
  })
})

describe('isInsider', () => {
  test('a lookup GitHub did not answer means no for now, and is asked again', async () => {
    let isDown = true
    const fake = fakeGithub({
      [PERMISSION]: () => {
        if (isDown) throw httpError(502)
        return { permission: 'admin' }
      },
    })
    const ref = refFor('github-blips')
    expect(await isInsider(ref, { login: 'mina' })).toBe(false)
    isDown = false
    expect(await isInsider(ref, { login: 'mina' })).toBe(true)
    expect(await isInsider(ref, { login: 'Mina' })).toBe(true)
    expect(fake.to(PERMISSION)).toHaveLength(2)
  })

  test('who writes to the bot is not turned away for GitHub’s silence, only for its no', async () => {
    let status = 502
    fakeGithub({
      [PERMISSION]: () => {
        throw httpError(status)
      },
    })
    const ref = { ...refFor('github-blips-again'), prNumber: 1 }
    const asks = (by: { login: string; association?: string }) =>
      readMention(ref, { by, body: '@code-whiskers why?', comment: null })
    await expect(asks({ login: 'mina' })).rejects.toThrow()
    status = 403
    expect(await asks({ login: 'mina' })).toBeNull()
    expect(await asks({ login: 'mina', association: 'MEMBER' })).toMatchObject({ author: 'mina' })
  })

  test('a bot is never one, even with write access', async () => {
    const fake = fakeGithub({ [PERMISSION]: { permission: 'admin' } })
    const ref = refFor('busy-bots')
    expect(await isInsider(ref, { login: 'renovate[bot]', association: 'MEMBER' })).toBe(false)
    expect(await isInsider(ref, { login: 'ci', isBot: true, association: 'OWNER' })).toBe(false)
    expect(fake.calls).toHaveLength(0)
  })
})

describe('the next review hears that a coding agent disagreed', () => {
  const Ruled = `**Stands.** Nothing drops it.${renderRulingMarker({ outcome: 'stands', round: 1 })}`
  const objection = (why: string) => renderAgentReply('laptop', 'disagree', why)

  async function told(repo: string, bodies: string[]) {
    const said = bodies.map((body) => ({ by: BOT, kind: 'Bot', body }))
    const thread = await github(repo, { said }).read()
    return buildPrContext({
      reviewCount: 1,
      conversation: { verdicts: [], discussion: [], inline: [] },
      botHandle: BOT,
      threads: thread ? [thread] : [],
    }).text
  }

  test('and what a check of the code made of that', async () => {
    const context = await told('refuted', [objection('It is per request.'), Ruled])
    expect(context).toContain('disagreed: It is per request. (checked against the code since')
  })

  test('and has to look itself at what no check has answered', async () => {
    const unanswered = [
      [objection('It is per request.')],
      [objection('It is.'), Ruled, objection('Look at req.ts:3.')],
      [objection('It is.'), Ruled, renderAgentReply('laptop', 'fixed', 'Copied per request now.')],
      [objection('It is.'), `${Ruled}\nas the bot would say`],
    ]
    for (const [at, bodies] of unanswered.entries()) {
      const context = await told(`unanswered-${at}`, bodies)
      expect(context).toContain('re-check it against the code')
      expect(context).not.toContain('checked against the code since')
    }
  })
})
