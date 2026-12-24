import { describe, expect, test } from 'bun:test'
import type { ProseSpan } from '../types'
import { toSpans } from './spans'

const text = (value: string): ProseSpan => ({ kind: 'text', text: value })
const code = (value: string): ProseSpan => ({ kind: 'code', text: value })
const strong = (...spans: ProseSpan[]): ProseSpan => ({ kind: 'strong', spans })
const emphasis = (...spans: ProseSpan[]): ProseSpan => ({ kind: 'emphasis', spans })
const link = (href: string, ...spans: ProseSpan[]): ProseSpan => ({ kind: 'link', href, spans })

describe('code and emphasis', () => {
  test('code and bold come apart from the words around them', () => {
    expect(toSpans('`req.body` is **never** checked')).toEqual([
      code('req.body'),
      text(' is '),
      strong(text('never')),
      text(' checked'),
    ])
  })

  test('a backtick inside double backticks is code, not a delimiter', () => {
    expect(toSpans('use `` a`b `` here')[1]).toEqual(code('a`b'))
  })

  test('marks nest, and code inside bold is still code', () => {
    expect(toSpans('**Use `x` *here***')).toEqual([
      strong(text('Use '), code('x'), text(' '), emphasis(text('here'))),
    ])
    expect(toSpans('`a ** b ** c`')).toEqual([code('a ** b ** c')])
  })

  test('a mark nobody closed stays as it was written', () => {
    for (const written of ['a `dangling tick and 2 ** 3', '**never closed', 'an [open bracket']) {
      expect(toSpans(written)).toEqual([text(written)])
    }
  })

  test('names, sums and paths keep their characters', () => {
    const written = '__init__, snake_case_name, 2*3*4, x**2 + y**2, src/**/*.ts and **/*.tsx'
    expect(toSpans(written)).toEqual([text(written)])
  })

  test('bold works inside a word of a language that has no spaces', () => {
    expect(toSpans('これは**重要**です')).toEqual([
      text('これは'),
      strong(text('重要')),
      text('です'),
    ])
  })

  test('a backslash hands a mark back to the text', () => {
    expect(toSpans('a \\*b\\* and C:\\temp')).toEqual([text('a *b* and C:\\temp')])
  })
})

describe('links', () => {
  test('a link keeps its words, a bare one leaves the punctuation to the sentence', () => {
    expect(toSpans('See [the `docs`](https://x.dev/a), or https://x.dev/b_(c).')).toEqual([
      text('See '),
      link('https://x.dev/a', text('the '), code('docs')),
      text(', or '),
      link('https://x.dev/b_(c)', text('https://x.dev/b_(c)')),
      text('.'),
    ])
    expect(toSpans('(https://x.dev)')).toEqual([
      text('('),
      link('https://x.dev', text('https://x.dev')),
      text(')'),
    ])
  })

  test('a target the page cannot follow is shown, never linked', () => {
    expect(toSpans('[click](javascript:alert(1))')).toEqual([
      text('click '),
      code('javascript:alert(1)'),
    ])
    expect(toSpans('[the test](tests/a.test.ts)')).toEqual([
      text('the test '),
      code('tests/a.test.ts'),
    ])
    expect(toSpans('<javascript:alert(1)>')).toEqual([text('<javascript:alert(1)>')])
  })

  test('an image is a link to it, and a badge is one link and not two', () => {
    expect(toSpans('![a chart](https://x.dev/p.png)')).toEqual([
      link('https://x.dev/p.png', text('a chart')),
    ])
    expect(toSpans('[![build](https://ci.dev/x.svg)](https://ci.dev)')).toEqual([
      link('https://ci.dev', text('build')),
    ])
  })

  test('a title, which often sits inside a link, never holds one', () => {
    expect(toSpans('`a` in **[b](https://x.dev)** and src/*.ts', true)).toEqual([
      code('a'),
      text(' in '),
      strong(text('[b](https://x.dev)')),
      text(' and src/*.ts'),
    ])
  })
})
