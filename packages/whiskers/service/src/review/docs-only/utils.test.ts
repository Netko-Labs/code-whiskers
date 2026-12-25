import { describe, expect, test } from 'bun:test'
import type { ReviewContract } from '@code-whiskers/whiskers-domain'
import { DOCS_ONLY_TITLE, DOCS_PATHS } from './constants'
import { docsOnlyCompletion, isDocsOnly, isDocsPath } from './utils'

function contract(patch: Partial<ReviewContract>): ReviewContract {
  return {
    pr: 'acme/shop#41',
    head: 'b'.repeat(40),
    round: 2,
    verdict: 'mergeable',
    blockers: [],
    suggestions: [],
    fixed_since_last_round: [],
    ...patch,
  }
}

const BLOCKER = {
  id: 'wf_000001',
  since_round: 1,
  file: 'src/a.ts',
  line: 10,
  severity: 'high' as const,
  title: 'A finding',
  done_when: 'a test covers it',
  evidence: null,
  thread: null,
}

describe('isDocsPath', () => {
  test('a bare pattern matches the file name in any folder; a path pattern matches from the root', () => {
    expect(isDocsPath('README.md', DOCS_PATHS)).toBe(true)
    expect(isDocsPath('packages/ui/CHANGELOG.md', DOCS_PATHS)).toBe(true)
    expect(isDocsPath('docs/agent-loop/SKILL.md', DOCS_PATHS)).toBe(true)
    expect(isDocsPath('docs/diagram.svg', DOCS_PATHS)).toBe(true)
    expect(isDocsPath('src/docs/index.ts', DOCS_PATHS)).toBe(false)
    expect(isDocsPath('src/readme.ts', DOCS_PATHS)).toBe(false)
  })

  test('a slash in front or at the end is read as in .gitignore, not matched against the name', () => {
    expect(isDocsPath('docs/api/index.html', ['/docs/**'])).toBe(true)
    expect(isDocsPath('docs/api/index.html', ['docs/'])).toBe(true)
    expect(isDocsPath('README.md', ['/README.md'])).toBe(true)
    expect(isDocsPath('packages/ui/README.md', ['/README.md'])).toBe(false)
    expect(isDocsPath('src/docs/index.ts', ['/docs/', 'docs/'])).toBe(false)
  })

  test('the last pattern that matches decides, and ! in front of it means not docs', () => {
    const patterns = ['*.md', 'docs/**', '!docs/api/**', 'docs/api/changes.html']
    expect(isDocsPath('docs/guide.html', patterns)).toBe(true)
    expect(isDocsPath('docs/api/schema.ts', patterns)).toBe(false)
    expect(isDocsPath('docs/api/changes.html', patterns)).toBe(true)
    expect(isDocsPath('packages/ui/PROMPT.md', ['*.md', '!PROMPT.md'])).toBe(false)
  })
})

describe('isDocsOnly', () => {
  test('every file must be docs', () => {
    expect(isDocsOnly(['README.md', 'docs/a.md'], DOCS_PATHS)).toBe(true)
    expect(isDocsOnly(['README.md', 'src/a.ts'], DOCS_PATHS)).toBe(false)
  })

  test('no files or no patterns is never docs-only', () => {
    expect(isDocsOnly([], DOCS_PATHS)).toBe(false)
    expect(isDocsOnly(['README.md'], [])).toBe(false)
  })

  test('a pattern that only takes files out never makes docs of the code', () => {
    const typed = ['!docs/private/**', '!README.md', '!!README.md', '/!docs/**', '!']
    for (const pattern of typed) {
      expect(isDocsOnly(['src/index.ts'], [pattern])).toBe(false)
      expect(isDocsOnly(['src/index.ts'], ['docs/**', pattern])).toBe(false)
    }
  })

  test('the repository sets its own patterns', () => {
    expect(isDocsOnly(['guide/intro.mdx'], ['guide/**'])).toBe(true)
    expect(isDocsOnly(['README.md'], ['guide/**'])).toBe(false)
  })
})

describe('docsOnlyCompletion', () => {
  test('a mergeable last round passes green, titled as not reviewed', () => {
    const done = docsOnlyCompletion(contract({}), 'a'.repeat(40))
    expect(done.conclusion).toBe('success')
    expect(done.output.title).toBe(DOCS_ONLY_TITLE)
    expect(done.output.summary).toContain('aaaaaaa')
    expect(done.output.text).toContain('"verdict": "mergeable"')
  })

  test('open blockers stay red: a docs push never turns them green', () => {
    const done = docsOnlyCompletion(
      contract({ verdict: 'needs_changes', blockers: [BLOCKER] }),
      'a'.repeat(40),
    )
    expect(done.conclusion).toBe('failure')
    expect(done.output.title).toBe(`${DOCS_ONLY_TITLE} · 1 blocker from round 2 still open`)
  })
})
