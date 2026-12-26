import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { emptyTestDatabase } from '@code-whiskers/test-db'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { db } from '@code-whiskers/whiskers-repository'
import { LoadAPIKeyError } from 'ai'
import * as factory from '../src/review/providers/factory'
import * as studio from '../src/shared/studio/studio-client'
import { CART, CART_DIFF, CART_LINES, cartFile, ROUNDS, SKIPS } from './support/cart'
import { eventually } from './support/eventually'
import { refuseCalls } from './support/github'
import { typeInConversation, typeOnThread } from './support/mention'
import { fakeMentionModel, timedOut } from './support/model'
import { openPullRequest, type PullRequest, REF } from './support/pull-request'
import { reviewPush } from './support/review-push'
import { lastWordOn, threadOn } from './support/threads'

const FIXED_LINE = 'const total = items.reduce(add, 0)'
const EYES_ON_THREAD = 'POST /repos/{owner}/{repo}/pulls/comments/{comment_id}/reactions'
const EYES_IN_CONVERSATION = 'POST /repos/{owner}/{repo}/issues/comments/{comment_id}/reactions'
const fix = (over = {}) =>
  JSON.stringify({ explanation: 'Sums every item.', suggestion: `  ${FIXED_LINE}`, ...over })

let pull: PullRequest

beforeEach(async () => {
  await emptyTestDatabase(db)
  pull = openPullRequest()
  pull.diff = CART_DIFF
  pull.files[CART] = cartFile()
  pull.raises = () => [SKIPS, ROUNDS]
  await reviewPush(pull)
})
afterEach(() => mock.restore())

/** What the thread on the first finding says last. */
const lastWord = () => lastWordOn(pull, 11)

const replyOnFinding = (words: string) => typeOnThread(REF, threadOn(pull, 11), words)
const comment = (words: string, id?: number) => typeInConversation(REF, words, id)

describe('fix, on a finding', () => {
  test('tells the model what the finding is, and suggests on its thread', async () => {
    const asked = fakeMentionModel(() => fix())
    await replyOnFinding('fix')
    expect(asked).toHaveLength(1)
    for (const told of [SKIPS.title, SKIPS.body, `${CART}:11`, `11:   ${CART_LINES[0]}`]) {
      expect(asked[0]).toContain(told)
    }
    expect(asked[0]).not.toContain(ROUNDS.title)
    expect(lastWord()).toBe(`Sums every item.\n\n\`\`\`suggestion\n  ${FIXED_LINE}\n\`\`\``)
    expect(pull.github.to(EYES_ON_THREAD)).toMatchObject([{ content: 'eyes' }])
  })

  test('proposes over the diff when GitHub does not serve the file, still naming the finding', async () => {
    delete pull.files[CART]
    const asked = fakeMentionModel(() => fix({ suggestion: null }))
    await replyOnFinding('fix')
    expect(asked).toHaveLength(1)
    expect(asked[0]).toContain(SKIPS.title)
    expect(asked[0]).toContain('Pull request diff:')
    expect(lastWord()).toBe('Sums every item.')
  })

  test('suggests nothing on lines that changed since', async () => {
    threadOn(pull, 11).isOutdated = true
    const asked = fakeMentionModel(() => fix({ suggestion: null }))
    await replyOnFinding('fix')
    expect(asked[0]).toContain('Pull request diff:')
    expect(asked[0]).not.toContain('Lines to replace')
  })
})

describe('fix, on the pull request', () => {
  test('is about what is open there', async () => {
    const asked = fakeMentionModel(() => fix({ suggestion: null }))
    await comment('fix')
    expect(asked[0]).toContain(`- high · ${CART}:11 · ${SKIPS.title}`)
    expect(asked[0]).toContain(`- high · ${CART}:12 · ${ROUNDS.title}`)
    expect(pull.comments.at(-1)?.body).toBe('@ana Sums every item.')
    expect(pull.github.to(EYES_IN_CONVERSATION)).toMatchObject([{ comment_id: 501 }])
  })

  test('asks no model when nothing is open and nothing is named', async () => {
    pull.dismissed = [`${CART}:${SKIPS.title}`, `${CART}:${ROUNDS.title}`]
    const asked = fakeMentionModel(() => fix({ suggestion: null }))
    await comment('fix')
    expect(asked).toEqual([])
    expect(pull.comments.at(-1)?.body).toStartWith('@ana No finding is open')
    await comment('fix the typo in the README')
    expect(asked).toHaveLength(1)
  })

  test('says so when another is being written, and drops the same request twice', async () => {
    let finish = () => {}
    const written = new Promise<void>((resolve) => {
      finish = resolve
    })
    const asked = fakeMentionModel(async () => {
      await written
      return fix({ suggestion: null })
    })
    const first = comment('fix', 501)
    await eventually(() => expect(asked).toHaveLength(1))
    await comment('fix', 501)
    expect(pull.comments).toEqual([])
    await replyOnFinding('fix')
    expect(lastWord()).toStartWith('A fix is already being written')
    finish()
    await first
    expect(asked).toHaveLength(1)
    expect(pull.comments).toHaveLength(1)
  })
})

describe('help', () => {
  test.each(['help', ''])(
    '%j lists the commands where it was asked, and asks no model',
    async (words) => {
      const asked = fakeMentionModel(() => 'Nothing to add.')
      await replyOnFinding(words)
      await comment(words)
      expect(lastWord()).toContain('- `@code-whiskers ignore [why]`, on a finding, dismisses it')
      expect(pull.comments.at(-1)?.body).toStartWith('@ana Write one of these')
      expect(pull.comments.at(-1)?.body).toContain('- `@code-whiskers review` reads the current')
      expect(lastWord()).toContain('settles a suggestion. A finding that blocks stays open until')
      expect(asked).toEqual([])
      expect(pull.github.to(EYES_ON_THREAD)).toEqual([])
    },
  )
})

describe('a request that fails is answered where it was made', () => {
  const failing = (error: unknown) => spyOn(factory, 'mentionModel').mockRejectedValue(error)

  test('a fix, after one call, on the thread', async () => {
    const asked = fakeMentionModel(() => 'not json at all')
    await expect(replyOnFinding('fix')).rejects.toThrow()
    expect(asked).toHaveLength(1)
    expect(lastWord()).toBe(
      "No fix was written: the model's answer could not be read. It may work a second time: ask again with `@code-whiskers fix`.",
    )
  })

  test('a question without a key, saying where to set one and never what the error said', async () => {
    failing(new LoadAPIKeyError({ message: 'key sk-secret is wrong' }))
    await expect(replyOnFinding('why?')).rejects.toThrow()
    expect(lastWord()).toStartWith(
      "The question was not answered: the model's key is missing or was refused. Set it in [Settings](",
    )
    expect(lastWord()).not.toContain('secret')
  })

  test('a question the AI Gateway refused the key for, by the name that has in production', async () => {
    failing(Object.assign(new Error('Unauthenticated.'), { name: 'GatewayError' }))
    await expect(replyOnFinding('why?')).rejects.toThrow()
    expect(lastWord()).toContain("the model's key is missing or was refused")
  })

  test('a question while the provider cannot be found on the network', async () => {
    failing(Object.assign(new TypeError('getaddrinfo ENOTFOUND'), { code: 'ENOTFOUND' }))
    await expect(replyOnFinding('why?')).rejects.toThrow()
    expect(lastWord()).toBe(
      "The question was not answered: the model's provider is busy or unreachable. In a few minutes, ask again.",
    )
  })

  test('one asked in the conversation, by name', async () => {
    failing(timedOut())
    await expect(comment('is this safe?')).rejects.toThrow()
    expect(pull.comments.at(-1)?.body).toBe(
      '@ana The question was not answered: the model did not answer in time. In a few minutes, ask again.',
    )
  })

  test('one on a thread that was deleted meanwhile, in the conversation', async () => {
    const node = threadOn(pull, 11)
    fakeMentionModel(() => {
      pull.threads = []
      return fix({ suggestion: null })
    })
    await typeOnThread(REF, node, 'fix')
    expect(pull.comments.at(-1)?.body).toBe('@ana Sums every item.')
  })

  test.each([
    ['ignore', 'ignore', 'The finding may not have been dismissed'],
    ['remember rule: tax is rounded', 'remember', 'The note may not have been saved'],
  ])(
    '%s, which the console has kept by then, never says it is lost',
    async (words, command, said) => {
      let tries = 0
      await refuseCalls((route) => route.endsWith('/replies') && ++tries === 1, 502)
      // Not with `rejects`: that waits without turning the loop, and each query then takes a second.
      const failure = await replyOnFinding(words).catch((error: Error) => error.message)
      expect(failure).toContain('502')
      expect(pull.toStudio).toHaveLength(1)
      expect(lastWord()).toBe(
        `${said}: GitHub did not answer. In a few minutes, ask again with \`@code-whiskers ${command}\`.`,
      )
    },
  )

  test('one whose answer cannot be worded still throws what broke it', async () => {
    const { app } = whiskersEnvConfig
    const { webBaseUrl } = app
    app.webBaseUrl = 'an address without a scheme'
    failing(new Error('the model broke'))
    const asking = comment('why?').finally(() => {
      app.webBaseUrl = webBaseUrl
    })
    await expect(asking).rejects.toThrow('the model broke')
    expect(pull.comments).toEqual([])
  })
})

describe('other commands', () => {
  test('a review that does not start says why', async () => {
    pull.settings = { isWatched: false }
    await comment('review')
    expect(pull.comments.at(-1)?.body).toBe(
      '@ana Reviews are paused for this repository. Ask again once they are resumed.',
    )
  })

  test('remember, typed as a reply, is answered on the thread and leads back to it', async () => {
    await replyOnFinding('remember rule: money is integer cents')
    expect(lastWord()).toStartWith('Remembered as a rule')
    const sourceUrl = threadOn(pull, 11).root.nodes[0]?.url
    expect(pull.toStudio.at(-1)).toMatchObject({
      path: 'memory',
      body: { kind: 'rule', paths: [CART], sourceUrl },
    })
    await comment('remember rule: tax is rounded')
    expect(pull.toStudio.at(-1)).toMatchObject({
      body: { paths: [], sourceUrl: 'https://github.com/acme/shop/pull/41' },
    })
  })

  test('a note that is too long is not saved in part: it says by how much', async () => {
    await comment(`remember rule: ${'a'.repeat(812)}`)
    expect(pull.comments.at(-1)?.body).toStartWith(
      '@ana Nothing was saved: that is 812 characters, and a note takes 600',
    )
    expect(pull.toStudio).toEqual([])
    await comment(`remember rule: ${'a'.repeat(600)}`)
    expect(pull.comments.at(-1)?.body).toStartWith('@ana Remembered as a rule')
  })

  test.each([
    [404, 'Nothing was saved: the console does not know `acme/shop` yet'],
    [422, 'Nothing was saved: the console refused it'],
    [503, 'Nothing was saved: the console did not answer'],
    [null, 'The note may not have been saved: the console did not answer'],
  ])('a note the console did not keep, answered with %p, says why', async (status, said) => {
    spyOn(studio, 'writeToStudio').mockResolvedValue({ isDone: false, status, value: null })
    await comment('remember rule: money is integer cents')
    expect(pull.comments.at(-1)?.body).toStartWith(`@ana ${said}`)
  })
})
