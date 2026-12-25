import { finding, review } from './utils'

/** What the two rounds are about: raised in the first, and still there in the second. */
export const RACE = {
  file: 'src/pay/retry.ts',
  line: 42,
  fingerprint: 'f-race',
  body: 'Two retries can both charge the card.',
  doneWhen: 'one attempt holds a lock',
  evidence: 'void charge(card)',
  suggestion: 'await charge(card)',
  sinceRound: 1,
  threadUrl: 'https://github.com/Acme/web/pull/7#discussion_r1',
}

export const FIRST = review('aaaaaaa', 1, { round: 1 })
export const SECOND = review('bbbbbbb', 2, { round: 2, fixedSinceLastRound: ['f-sum'] })
export const FOUND = [
  finding('aaaaaaa', 'The retry charges twice', RACE),
  finding('aaaaaaa', 'The sum is wrong', { fingerprint: 'f-sum', file: 'src/sum.ts' }),
  finding('bbbbbbb', 'The retry charges twice', RACE),
]
