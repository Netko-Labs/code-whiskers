import { describe, expect, test } from 'bun:test'
import { remarksOf } from './remarks'
import type { ReadingGaps } from './types'

const NONE: ReadingGaps = {
  isMemoryUnread: false,
  liveErrors: 0,
  conventions: [],
  isDescriptionCut: false,
  conversation: { threads: 0, comments: 0, isUnread: false },
  leftOut: [],
  leftOutBy: [],
  takenForOutput: [],
}

describe('remarksOf', () => {
  test('a reviewer that was told everything has nothing to remark', () => {
    expect(remarksOf(NONE)).toEqual([])
  })

  test('whoever did not answer is named, with what that means for the review', () => {
    const remarks = remarksOf({
      ...NONE,
      isMemoryUnread: true,
      conventions: null,
      conversation: { ...NONE.conversation, isUnread: true },
    })
    expect(remarks).toEqual([
      expect.stringContaining('Team memory was not read: the CodeWhiskers console did not answer'),
      expect.stringContaining('conventions were not read: GitHub did not answer'),
      expect.stringContaining('was not read in full: GitHub did not answer'),
    ])
  })

  test('files taken for build output are named, the first few of many, and none pings anybody', () => {
    const files = [
      'build/release.ts',
      'build/`@acme/team`.ts',
      'out/run.ts',
      'out/a.ts',
      'out/b.ts',
    ]
    expect(remarksOf({ ...NONE, takenForOutput: files })).toEqual([
      'Taken for build output and not read: `build/release.ts`, `build/@acme/team.ts`, `out/run.ts` and 2 more.',
    ])
  })

  test('what did not fit is one sentence, and a heading in it can neither mark up nor ping', () => {
    const sections = ['Deploy', '`@acme/team` <b>rules</b>', 'Commands', 'Handoff', 'Notes']
    expect(
      remarksOf({
        ...NONE,
        conventions: [
          { path: 'CLAUDE.md', sections },
          { path: 'apps/web/CLAUDE.md', sections: [] },
        ],
        isDescriptionCut: true,
        liveErrors: 3,
        conversation: { threads: 1, comments: 12, isUnread: false },
      }),
    ).toEqual([
      'Left out of what the reviewer was told: “Deploy”, “acme/team brules/b”, “Commands” and 2 more in CLAUDE.md; all of apps/web/CLAUDE.md; part of the pull request’s description; 1 open conversation; 12 older comments; 3 live errors in the changed files.',
    ])
  })
})
