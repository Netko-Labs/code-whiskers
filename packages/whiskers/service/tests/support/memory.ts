import type { MemoryNote } from '../../src/review/types'

/** More team rules than a review has room for, the first ones closest to the change. */
export const tooManyRules = (count = 20): MemoryNote[] =>
  Array.from({ length: count }, (_, at) => ({
    id: `00000000-0000-4000-8000-${String(at).padStart(12, '0')}`,
    kind: 'rule',
    body: `Rule ${at}: `.padEnd(600, 'always check it. '),
    paths: [],
    isRepositoryNote: true,
    rank: count - at,
  }))
