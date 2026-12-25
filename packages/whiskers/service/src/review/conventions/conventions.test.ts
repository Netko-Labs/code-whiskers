import { afterEach, describe, expect, mock, test } from 'bun:test'
import { fakeGithub, httpError } from '../../../tests/support/github'
import { buildConventionsContext } from './context'
import { applicableDirectories, candidatePaths, fetchConventions, importsOf } from './fetch'

const REF = { owner: 'acme', repo: 'shop', prNumber: 41 }

afterEach(() => mock.restore())

describe('applicableDirectories', () => {
  test('the root and every ancestor of each changed file', () => {
    expect([...applicableDirectories(['apps/studio/src/a.ts', 'README.md'])].sort()).toEqual([
      '',
      'apps',
      'apps/studio',
      'apps/studio/src',
    ])
  })
})

describe('importsOf', () => {
  test('resolves @imports from the importing file, not the repo root', () => {
    expect(importsOf('See @docs/conventions.md for style.', 'CLAUDE.md')).toEqual([
      'docs/conventions.md',
    ])
    expect(importsOf('@../shared/rules.md', 'apps/studio/CLAUDE.md')).toEqual([
      'apps/shared/rules.md',
    ])
  })

  test('ignores emails, handles and paths that climb out of the repo', () => {
    expect(importsOf('mail juan@example.com or ping @juan', 'CLAUDE.md')).toEqual([])
    expect(importsOf('@../../outside.md', 'CLAUDE.md')).toEqual([])
  })
})

describe('fetchConventions', () => {
  /** Answers with the paths that were asked for. */
  const github = (files: Record<string, string | number>): string[] => {
    const asked: string[] = []
    fakeGithub({
      'GET /repos/{owner}/{repo}/git/trees/{tree_sha}': {
        truncated: false,
        tree: Object.keys(files).map((path) => ({ type: 'blob', path })),
      },
      'GET /repos/{owner}/{repo}/contents/{path}': ({ path }) => {
        asked.push(String(path))
        const content = files[String(path)] ?? 404
        if (typeof content === 'number') throw httpError(content)
        return { content: Buffer.from(content).toString('base64'), encoding: 'base64' }
      },
    })
    return asked
  }

  test('an AGENTS.md that links to CLAUDE.md is read once, and what both import too', async () => {
    const text = 'Follow @docs/style.md, never @docs/gone.md.'
    github({ 'CLAUDE.md': text, 'AGENTS.md': text, 'docs/style.md': 'Use Bun.' })
    expect(await fetchConventions(REF, 'base000', ['src/a.ts'])).toEqual([
      { path: 'CLAUDE.md', content: text },
      { path: 'docs/style.md', content: 'Use Bun.' },
    ])
  })

  test('what an imported file imports is read too, and each file once', async () => {
    const files = {
      'CLAUDE.md': '@docs/rules.md',
      'docs/rules.md': 'No any. Money: @./style/money.md',
      'docs/style/money.md': 'Integer cents, see @../rules.md and @../../CLAUDE.md',
    }
    const asked = github(files)
    expect(await fetchConventions(REF, 'base000', ['src/a.ts'])).toEqual(
      Object.entries(files).map(([path, content]) => ({ path, content })),
    )
    expect(asked).toEqual(Object.keys(files))
  })

  test('a chain of imports is followed five files deep, and of many at once some are only named', async () => {
    const paths = Array.from({ length: 20 }, (_, at) => `docs/${at}.md`)
    const files = (textOf: (at: number) => string) =>
      Object.fromEntries(paths.map((path, at) => [path, textOf(at)]))
    github({ 'CLAUDE.md': '@docs/0.md', ...files((at) => `Rule ${at}. @./${at + 1}.md`) })
    const chain = await fetchConventions(REF, 'base000', [])
    expect(chain.map(({ path }) => path)).toEqual(['CLAUDE.md', ...paths.slice(0, 5)])

    github({ 'CLAUDE.md': paths.map((path) => `@${path}`).join('\n'), ...files((at) => `${at}`) })
    const many = await fetchConventions(REF, 'base000', [])
    expect(many.filter(({ content }) => content === null)).toHaveLength(4)
    expect(many).toHaveLength(21)
  })

  test('a file GitHub fails on is named, not forgotten', async () => {
    github({ 'CLAUDE.md': 'Use Bun.', 'apps/web/CLAUDE.md': 502 })
    const files = await fetchConventions(REF, 'base000', ['apps/web/a.ts'])
    expect(files).toEqual([
      { path: 'CLAUDE.md', content: 'Use Bun.' },
      { path: 'apps/web/CLAUDE.md', content: null },
    ])
    expect(buildConventionsContext(files, []).left).toEqual([
      { path: 'apps/web/CLAUDE.md', sections: [] },
    ])
  })
})

describe('buildConventionsContext', () => {
  /** A document of `count` sections, each about something of its own and 1,500 characters long. */
  const long = (topic: string, count: number) =>
    Array.from({ length: count }, (_, at) =>
      `## ${topic} ${at}\n${`All about ${topic} number ${at}. `.repeat(80)}`.slice(0, 1_500),
    )

  test('nothing to say without files', () => {
    expect(buildConventionsContext([], [])).toEqual({ text: '', left: [] })
  })

  test('two long files both arrive whole while there is room', () => {
    const files = [
      { path: 'CLAUDE.md', content: long('Layers', 8).join('\n') },
      { path: 'docs/conventions.md', content: long('Style', 11).join('\n') },
    ]
    const { text, left } = buildConventionsContext(files, ['src/a.ts'])
    expect(left).toEqual([])
    for (const { content } of files) expect(text).toContain(content)
  })

  test('a one-line file hands its share to the long one', () => {
    const agents = long('Rules', 20).join('\n')
    const { text, left } = buildConventionsContext(
      [
        { path: 'CLAUDE.md', content: '@AGENTS.md' },
        { path: 'AGENTS.md', content: agents },
      ],
      [],
    )
    expect(left).toEqual([])
    expect(text).toContain('### CLAUDE.md\n@AGENTS.md')
    expect(text).toContain(agents)
  })

  test('past the room, the sections about the changed files are read and the rest is named', () => {
    const sections = [
      ...long('Style', 30),
      '## Migrations\nA file under drizzle/ is never edited by hand.',
      ...long('Words', 10),
    ]
    const { text, left } = buildConventionsContext(
      [{ path: 'CLAUDE.md', content: sections.join('\n') }],
      ['packages/db/drizzle/0014_x.sql'],
    )
    expect(text).toContain('A file under drizzle/ is never edited by hand.')
    expect(text).toContain('## Style 0\n')
    expect(text.length).toBeLessThan(33_000)
    const [cut] = left
    expect(cut?.path).toBe('CLAUDE.md')
    expect(cut?.sections).toContain('Words 9')
    expect(cut?.sections).not.toContain('Migrations')
    expect(text).toMatch(/\[Left out for want of room: “Style \d+”, .+ and \d+ more\]$/)
  })
})

describe('candidatePaths', () => {
  test('a truncated tree probes the root first, then each ancestor', () => {
    expect(candidatePaths(applicableDirectories(['apps/studio/a.ts']))).toEqual([
      'CLAUDE.md',
      'AGENTS.md',
      'apps/CLAUDE.md',
      'apps/AGENTS.md',
      'apps/studio/CLAUDE.md',
      'apps/studio/AGENTS.md',
    ])
  })
})
