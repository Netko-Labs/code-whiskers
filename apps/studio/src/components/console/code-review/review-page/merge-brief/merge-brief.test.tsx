import { describe, expect, test } from 'bun:test'
import { proseOf, renderPage } from '@/shared/render-page'
import {
  FIRST,
  finding,
  openedOn,
  type PullRequestSeed,
  RACE,
  review,
  seedPullRequest,
} from '../../shared/review-fixtures'
import { ReviewPage } from '..'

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

const clean = (id: string, round: number, remarks: string[] = []) =>
  review(id, round, {
    loopVerdict: 'mergeable',
    verdict: 'approve',
    round,
    fixedSinceLastRound: [],
    remarks,
  })

describe('what to look at before a merge', () => {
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

    const title = 'The retry charges twice'
    const { html, words } = await open({
      pushes: [clean('bbbbbbb', 2), FIRST],
      findings: [finding('aaaaaaa', title, RACE)],
      brief: { waived: [{ ...RACE, severity: 'high', title }, GONE] },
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
      pushes: [clean('aaaaaaa', 1, [remark])],
      findings: [],
      brief: { remarks: [remark, unsaid] },
    })
    for (const without of [remark, unsaid]) expect(words.split(without)).toHaveLength(2)
    expect(words).not.toContain('Nothing stands out')
  })
})
