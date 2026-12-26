import { expect, test } from 'bun:test'
import { NAV_GROUPS } from '@/components/console/shared/console-data'
import { readSources } from '@/shared/read-sources'

/** Biome writes strings in single quotes, so a double-quoted one holds an apostrophe. */
const IN_A_STRING = /"[^"\n]*[A-Za-z]'(t|s|re|ve|ll|d|m)\b[^"\n]*"/
const IN_MARKUP = /^\s*[^\s/*'"`][^'"`{}=;]*[A-Za-z]'(t|s|re|ve|ll|d|m)\b[^'"`]*$/
/** Of many: "the projects’ keys". */
const OF_MANY = /^\s*[^\s/*'"`][^'"`{}=;]*[a-z]s' [a-z][^'"`{}=;]*$/
const COMMENT = /^\s*(\/\/|\/?\*|\{\/\*)/

/** A line of the code to paste, comment and all. */
const PASTED = ['components/console/shared/project-setup/lib/utils/guide-javascript.ts']

/** Words up to an ellipsis; what is cut short (`cw_…`, a sha) has none right before it. */
const WORDS_LEFT_OPEN = /[^'"`<>{}]*\p{L}…/gu
const PENDING = /\p{L}ing\b/u
const PLACEHOLDER = /placeholder/i
const SEARCH_HINT = /^(Search|Find|Filter)\b/

const OPENS_IN = /\bOpen in ([A-Z][a-z]+(?: [a-z]+)*)/g
const OPENS_A_LIST =
  /\bOpen (issues|logs|traces|pull requests|repositories|releases|destinations|alert rules|projects)\b/
/** One thing that follows by its name (`Open issue ${id}`) needs no article. */
const OPENS_ONE_BARE =
  /\bOpen (destination|issue|project|pull request|release|repository|review|rule|trace)\b(?! \$\{)/
/** The column counts the issues nobody resolved. */
const SAYS_OPEN = ['components/console/projects/project-list/project-list-header.tsx']

/** An account's picture takes the initials of the name it chose; its words are the login. */
const NAMES_ACCOUNTS = ['components/console/settings/github/installation-row.tsx']

/** The three that know it: the watch, the health check, and all of the worker's lists missing. */
const NAMES_THE_WORKER = [
  'components/console/settings/shared/instance-problems/lib/utils.ts',
  'components/console/shared/console-data/values/console-meta.ts',
  'components/console/shared/outage/lib/values.ts',
]

async function linesOfCopy(): Promise<{ path: string; line: string }[]> {
  return (await readSources('')).flatMap(({ path, text }) =>
    text
      .split('\n')
      .filter((line) => !COMMENT.test(line))
      .map((line) => ({ path, line })),
  )
}

test('an apostrophe a person reads is a curly one', async () => {
  const straight = (await linesOfCopy()).filter(
    ({ path, line }) =>
      IN_A_STRING.test(line) ||
      (path.endsWith('.tsx') && (IN_MARKUP.test(line) || OF_MANY.test(line))),
  )
  expect(straight.map(({ path }) => path)).toEqual(PASTED)
})

test('an ellipsis says something is under way, never that a dialog follows', async () => {
  const open = (await linesOfCopy()).flatMap(({ path, line }) => {
    const phrases = PLACEHOLDER.test(line) ? [] : (line.match(WORDS_LEFT_OPEN) ?? [])
    return phrases
      .filter((phrase) => !PENDING.test(phrase) && !SEARCH_HINT.test(phrase))
      .map((phrase) => `${path}: ${phrase}`)
  })
  expect(open).toEqual([])
})

test('a GitHub account goes by its login, as in front of its repositories', async () => {
  const named = (await linesOfCopy()).filter(({ line }) => /\bname \?\? (\w+\.)?login\b/.test(line))
  expect(named.map(({ path }) => path)).toEqual(NAMES_ACCOUNTS)
})

test('a page blames an outage by OutageSentence: it may be studio, or the network', async () => {
  const named = (await linesOfCopy()).filter(({ line }) =>
    /\bWhiskers (is not answering|did not send)\b/.test(line),
  )
  expect(named.map(({ path }) => path).sort()).toEqual(NAMES_THE_WORKER)
})

test('a link that names the page it opens calls it what the sidebar does', async () => {
  const pages = NAV_GROUPS.flatMap(({ items }) => items.map(({ label }) => label))
  const named = (await linesOfCopy()).flatMap(({ line }) =>
    [...line.matchAll(OPENS_IN)].map(([, page]) => page),
  )
  expect(pages).toEqual(expect.arrayContaining([...new Set(named)]))
  expect(named.length).toBeGreaterThan(2)
})

test('a button to a list says See: open issues are the ones nobody resolved', async () => {
  const lists = (await linesOfCopy()).filter(({ line }) => OPENS_A_LIST.test(line))
  expect(lists.map(({ path }) => path)).toEqual(SAYS_OPEN)
})

test('a button to one thing says Open the', async () => {
  const bare = (await linesOfCopy()).filter(({ line }) => OPENS_ONE_BARE.test(line))
  expect(bare.map(({ path }) => path)).toEqual([])
})
