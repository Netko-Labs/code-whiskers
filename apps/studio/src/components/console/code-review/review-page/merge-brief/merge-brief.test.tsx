import { describe, expect, test } from 'bun:test'
import { repositoriesQuery } from '@/integrations/studio-api'
import type { WhiskersReview } from '@/integrations/whiskers'
import { failRead } from '@/shared/fail-read'
import { proseOf, renderPage } from '@/shared/render-page'
import {
  answered,
  FIRST,
  finding,
  openedOn,
  type PullRequestSeed,
  RACE,
  review,
  seedPullRequest,
  withRepository,
} from '../../shared/review-fixtures'
import { ReviewPage } from '..'

const TITLE = 'The retry charges twice'

const GONE = {
  ...RACE,
  fingerprint: 'f-gone',
  severity: 'high',
  title: 'Card is kept',
  threadUrl: 'https://github.com/Acme/web/pull/7#discussion_r9',
}

async function open(seed: PullRequestSeed) {
  const html = await renderPage(<ReviewPage reviewId={openedOn(seed)} />, {
    seed: seedPullRequest(seed),
  })
  return { html, words: proseOf(html) }
}

const clean = (id: string, round: number, extra: Partial<WhiskersReview> = {}) =>
  review(id, round, {
    loopVerdict: 'mergeable',
    verdict: 'approve',
    round,
    fixedSinceLastRound: [],
    ...extra,
  })

describe('what to look at before a merge', () => {
  test('names a blocker answered on GitHub after its round, with who did, in every count', async () => {
    const { html, words } = await open({
      pushes: [clean('aaaaaaa', 1)],
      findings: [],
      answered: [answered(finding('aaaaaaa', TITLE, RACE))],
      brief: { waived: [{ ...RACE, severity: 'high', title: TITLE }] },
    })
    expect(words).toContain(
      'Not checked One finding held the merge, and Whiskers did not check whether it is fixed.',
    )
    expect(words).toMatch(new RegExp(`${TITLE} .*resolved on GitHub by @ada`))
    expect(words).toContain('Answered 1 finding')
    expect(words).toContain('1 raised')
    expect(html).toContain('1 of 1 finding settled')
    expect(words).not.toContain('Nothing stands out')
  })

  test('leaves out one that a second look at the code withdrew', async () => {
    const { words } = await open({
      pushes: [clean('aaaaaaa', 1, { withdrawnSinceLastRound: [RACE.fingerprint] })],
      findings: [],
      answered: [answered(finding('aaaaaaa', TITLE, RACE), { how: 'withdrawn', by: 'laptop' })],
      brief: {},
    })
    expect(words).not.toContain('Not checked')
    expect(words).toContain('Nothing stands out')
    expect(words).toContain('1 withdrawn, 1 raised')
  })

  test('names a blocker that only GitHub still knows, and none of them twice', async () => {
    const alone = await open({
      pushes: [clean('aaaaaaa', 1)],
      findings: [],
      brief: { waived: [GONE] },
    })
    expect(alone.words).toContain(
      'One finding held the merge, and Whiskers did not check whether it is fixed.',
    )
    expect(alone.words).toContain('answered on GitHub')
    expect(alone.html).toContain(`href="${GONE.threadUrl}"`)
    expect(alone.words).not.toContain('Nothing stands out')

    const { html, words } = await open({
      pushes: [clean('bbbbbbb', 2), FIRST],
      findings: [finding('aaaaaaa', TITLE, RACE)],
      brief: { waived: [{ ...RACE, severity: 'high', title: TITLE }, GONE] },
    })
    expect(words).toContain(
      'Two findings held the merge, and Whiskers did not check whether they are fixed.',
    )
    expect(html.split(GONE.title)).toHaveLength(2)
  })

  test('says what the brief went without as well as what the review did, each once', async () => {
    const remark = 'Team memory was not read: studio did not answer.'
    const unsaid = 'GitHub did not say what people answered there.'
    const { words } = await open({
      pushes: [clean('aaaaaaa', 1, { remarks: [remark] })],
      findings: [],
      brief: { remarks: [remark, unsaid] },
    })
    for (const without of [remark, unsaid]) expect(words.split(without)).toHaveLength(2)
    expect(words).not.toContain('Nothing stands out')
  })

  test('of a layer it says that the open ones below it are merged too', async () => {
    const wordsOf = async (stackPosition: number | null) => {
      const pullRequest = { stackNumber: 119, stackPosition }
      const seed = { pushes: [clean('aaaaaaa', 1)], findings: [], brief: {}, pullRequest }
      return (await open(seed)).words
    }
    const along = 'Also merged Every open layer below it in stack #119.'
    expect(await wordsOf(3)).toContain(along)
    expect(await wordsOf(null)).toContain(along)
    expect(await wordsOf(1)).not.toContain('Also merged')
  })

  test('holds the place of who merges until the repositories are read, and no longer', async () => {
    const seed: PullRequestSeed = { pushes: [clean('aaaaaaa', 1)], findings: [], brief: {} }
    const briefWith = async (more?: PullRequestSeed['more']) => {
      const { html } = await open({ ...seed, more })
      const [, rest = ''] = html.split('Before you merge')
      return rest.slice(0, rest.indexOf('</section>'))
    }
    const read = await briefWith(withRepository({}))
    expect(proseOf(read)).toContain('Who merges')
    expect(read).not.toContain('data-slot="skeleton"')
    const asked = await briefWith()
    expect(proseOf(asked)).not.toContain('Who merges')
    expect(asked).toContain('data-slot="skeleton"')
    const failed = await briefWith((queryClient) =>
      failRead(queryClient, repositoriesQuery().queryKey),
    )
    expect(failed).not.toContain('data-slot="skeleton"')
  })
})
