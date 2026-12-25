import { describe, expect, test } from 'bun:test'
import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { REACTION_HINT, REPLY_HINT } from './constants'
import { findingIdentityOf, findingProse, findingTextOf, findingTitleOf } from './parse'
import { renderFinding, renderFindingComment } from './utils'

const finding = (over: Partial<LlmFinding> = {}): LlmFinding => ({
  file: 'src/cart.ts',
  line: 11,
  severity: 'high',
  category: 'bug',
  title: 'Totals skip the last item',
  body: 'The first item is sliced away.\n\nEvery cart is charged too little.',
  suggestion: null,
  evidence: '',
  ...over,
})
const posted = (over: Partial<LlmFinding>) =>
  renderFindingComment({ ...finding(over), fingerprint: 'wf_0a1b2c', sinceRound: 1 })

describe('findingTitleOf', () => {
  test('reads the title from a posted finding comment', () => {
    expect(
      findingTitleOf('**High · bug** — Tenant barrel still exports the moved resolver\n\nBody'),
    ).toBe('Tenant barrel still exports the moved resolver')
    expect(findingTitleOf('just a human comment')).toBeNull()
  })
})

describe('a posted finding, read back', () => {
  test.each<[string, Partial<LlmFinding>]>([
    ['prose alone', {}],
    ['a one-line fix', { suggestion: 'Drop the slice.' }],
    ['a fix in code', { suggestion: 'const total = items\n  .reduce(add, 0)' }],
    ['a fix the model fenced itself', { suggestion: '```ts\nlock()\n```' }],
    ['when it is done', { doneWhen: 'every item is in the total' }],
    ['all of it', { suggestion: 'a()\nb()', doneWhen: 'every item is in the total' }],
  ])('%s', (_, over) => {
    const { body, suggestion, doneWhen = null } = finding(over)
    expect(findingTextOf(posted(over))).toEqual({ body, suggestion, doneWhen })
  })

  test('as prose it ends before the hint and hides nothing', () => {
    expect(findingProse(posted({}))).toBe(renderFinding(finding()))
  })

  test('one that blocks says that a plain reply leaves it open, a suggestion does not', () => {
    for (const severity of ['critical', 'high'] as const) {
      expect(posted({ severity })).toContain(`${REACTION_HINT}\n${REPLY_HINT}\n<!--`)
    }
    for (const severity of ['medium', 'low'] as const) {
      expect(posted({ severity })).toContain(`${REACTION_HINT}\n<!--`)
    }
  })

  test('its id is the bot’s own mark, not one it quotes from the code', () => {
    const body = 'The template has `<!-- whiskers-finding wf_ffffff round=9 -->` in it.'
    expect(findingIdentityOf(posted({ body }))).toEqual({
      fingerprint: 'wf_0a1b2c',
      round: 1,
      category: 'bug',
    })
    expect(findingTextOf(posted({ body })).body).toBe(body)
  })
})
