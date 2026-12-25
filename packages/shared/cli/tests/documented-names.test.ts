import { expect, test } from 'bun:test'
import * as path from 'node:path'
import {
  DOCUMENTS,
  isAnswered,
  isInTree,
  isReadable,
  linksFromCode,
  matching,
  read,
  spansOf,
  unknownIn,
} from './documents'

/** Names of other programs, of another repository, and of the example in the README. */
const ELSEWHERE = new Set([
  '20b366c',
  'booked',
  'brand-assets',
  'cloudflared',
  'ignore_startup_parameters',
  'initialinterval',
  'otlphttp',
  'routers',
  'shimmer',
  'skills',
  'traefik',
  'whiskers-loop',
])
/** better-auth answers here, by routes of its own. */
const BETTER_AUTH = '/api/auth/'

const ROUTE = /^(?:(?:GET|POST|PUT|PATCH|DELETE) )?(?:<\w+>)?(\/[a-z][^\s?]*)$/
const PATH = /^(?:apps|packages|docs|tasks|turbo|patches|\.github)\/\S+$/

const spans = DOCUMENTS.flatMap(spansOf)
const tell = (wrongIn: (span: string) => string[]) =>
  spans.flatMap(({ text, at }) => wrongIn(text).map((name) => `${at} ${name}`))

/** Two shorthands: `/a/b|c` and `/a/{b,c}`. */
function routesIn(span: string): string[] {
  const route = ROUTE.exec(span)?.[1]
  if (!route) return []
  const [, start = '', ends = ''] = /^(.*\/)\{?([^/]*[|,][^/]*?)\}?$/.exec(route) ?? []
  return ends ? ends.split(/[|,]/).map((end) => start + end) : [route]
}

test('what a document names as code is in the code', () => {
  const missing = tell((span) => {
    if (ROUTE.test(span) || PATH.test(span)) return []
    return unknownIn(span).filter((name) => !ELSEWHERE.has(name))
  })
  expect(missing).toEqual([])
})

test('the files and folders it names are there', () => {
  expect(tell((span) => (PATH.test(span) && !isInTree(span) ? [span] : []))).toEqual([])
})

test('the addresses it names are answered', () => {
  const missing = tell((span) =>
    routesIn(span).filter((route) => !route.startsWith(BETTER_AUTH) && !isAnswered(route)),
  )
  expect(missing).toEqual([])
})

test('its links lead somewhere, and so do those that lead to it', () => {
  const links = DOCUMENTS.flatMap((file) =>
    [...read(file).matchAll(/\]\((?!https?:)([^)#\s]*)(#?[^)\s]*)\)/g)].map(
      ([, to, anchor = '']) => (to ? path.join(path.dirname(file), to) : file) + anchor,
    ),
  )
  const fromCode = linksFromCode()
  expect(fromCode.length).toBeGreaterThan(0)
  expect([...links, ...fromCode].filter((target) => !isReadable(target))).toEqual([])
})

test('the architecture describes every table there is, and no other', () => {
  const architecture = 'docs/architecture.md'
  const tables = matching('packages/*/domain/src/db/*.ts').flatMap((file) =>
    [...read(file).matchAll(/pgTable\(\s*'(\w+)'/g)].map(([, name]) => name),
  )
  const named = new Set(spansOf(architecture).map(({ text }) => text.split('.')[0]))
  const described = [...read(architecture).matchAll(/^(?:- )?\*\*`(\w+)`/gm)].map(
    ([, name]) => name,
  )
  expect(tables.length).toBeGreaterThan(0)
  expect(described.length).toBeGreaterThan(0)
  expect(tables.filter((name) => !named.has(name))).toEqual([])
  expect(described.filter((name) => !tables.includes(name))).toEqual([])
})

test('the architecture says what every live topic stands for, and no other', () => {
  const [, list = ''] =
    /REALTIME_TOPICS = \[([^\]]+)/.exec(read('packages/studio/domain/src/schemas/realtime.ts')) ??
    []
  const topics = list.match(/(?<=')\w+(?=')/g) ?? []
  const [table = ''] = /^\| Topic \|.*\n(?:\|.*\n)+/m.exec(read('docs/architecture.md')) ?? []
  const explained = table.split('\n').flatMap((row) => row.split('|')[1]?.match(/\w+(?=`)/g) ?? [])
  expect(topics.length).toBeGreaterThan(0)
  expect(explained.sort()).toEqual(topics.sort())
})

test('every variable the apps read is explained', () => {
  const asked = matching('packages/{configs/*,shared/observability,shared/logger}/src/**/*.ts')
    .filter((file) => !file.endsWith('.test.ts'))
    .flatMap((file) => [...read(file).matchAll(/\benv(?:\.|, ')([A-Z][A-Z\d_]+)/g)])
    .map(([, name = '']) => name)
  const told = [...DOCUMENTS, ...matching('apps/*/sample.env')].map(read).join('\n')
  expect(asked.length).toBeGreaterThan(0)
  expect([...new Set(asked)].filter((name) => !new RegExp(`\\b${name}\\b`).test(told))).toEqual([])
})
