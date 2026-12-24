import { describe, expect, test } from 'bun:test'
import type { ProseBlock, ProseItem } from '../types'
import { toBlocks } from './blocks'

const paragraph = (text: string): ProseBlock => ({ kind: 'paragraph', text })
const code = (text: string): ProseBlock => ({ kind: 'code', text })
const item = (...blocks: ProseBlock[]): ProseItem => ({ isDone: null, blocks })
const bullets = (...items: ProseItem[]): ProseBlock => ({
  kind: 'list',
  items,
  isOrdered: false,
  start: 1,
})
const numbered = (start: number, ...items: ProseItem[]): ProseBlock => ({
  kind: 'list',
  items,
  isOrdered: true,
  start,
})

describe('paragraphs and code', () => {
  test('paragraphs, lists and fences, in the order they were written', () => {
    expect(
      toBlocks('Two things\nchange:\n\n- one\n  more\n- two\n\n```ts\nconst a = 1\n\n```'),
    ).toEqual([
      paragraph('Two things change:'),
      bullets(item(paragraph('one more')), item(paragraph('two'))),
      code('const a = 1\n'),
    ])
  })

  test('a fence the model never closed still shows its code', () => {
    expect(toBlocks('```\nbun test')).toEqual([code('bun test')])
    expect(toBlocks('')).toEqual([])
    expect(toBlocks('```\n```')).toEqual([])
  })

  test('backticks around a command on one line do not swallow the rest', () => {
    expect(toBlocks('```bun test``` first.\nThen commit.')).toEqual([
      paragraph('```bun test``` first. Then commit.'),
    ])
  })

  test('a longer fence holds a shorter one, and tildes fence too', () => {
    expect(toBlocks('````md\n```ts\na\n```\n````\nafter')).toEqual([
      code('```ts\na\n```'),
      paragraph('after'),
    ])
    expect(toBlocks('~~~\n**a**\n~~~')).toEqual([code('**a**')])
  })

  test('lines that end the Windows way read the same', () => {
    expect(toBlocks('one\r\n\r\n- a\r\n\r\n```\r\ncode\r\n```\r\n')).toEqual([
      paragraph('one'),
      bullets(item(paragraph('a'))),
      code('code'),
    ])
  })
})

describe('lists', () => {
  test('a list needs no blank line above it', () => {
    expect(toBlocks('Checked:\n- keys\n- roles').map(({ kind }) => kind)).toEqual([
      'paragraph',
      'list',
    ])
    expect(toBlocks('Checked:\n1. keys\n2. roles')).toEqual([
      paragraph('Checked:'),
      numbered(1, item(paragraph('keys')), item(paragraph('roles'))),
    ])
  })

  test('a year at the start of a line is not a list', () => {
    expect(toBlocks('We shipped it in\n2026. That was late.')).toEqual([
      paragraph('We shipped it in 2026. That was late.'),
    ])
  })

  test('steps go on counting after the code between them', () => {
    expect(toBlocks('1. First\n\n```\na\n```\n\n2) Second\n3) Third')).toEqual([
      numbered(1, item(paragraph('First'))),
      code('a'),
      numbered(2, item(paragraph('Second')), item(paragraph('Third'))),
    ])
  })

  test('an item keeps what is indented under it', () => {
    expect(toBlocks('1. Run\n   ```sh\n   bun test\n     --watch\n   ```\n2. Look')).toEqual([
      numbered(1, item(paragraph('Run'), code('bun test\n  --watch')), item(paragraph('Look'))),
    ])
    expect(toBlocks('- one\n\t- in\n- two')).toEqual([
      bullets(item(paragraph('one'), bullets(item(paragraph('in')))), item(paragraph('two'))),
    ])
  })

  test('a task says whether it is done', () => {
    expect(toBlocks('- [ ] write\n- [x] ship')).toEqual([
      bullets(
        { isDone: false, blocks: [paragraph('write')] },
        { isDone: true, blocks: [paragraph('ship')] },
      ),
    ])
  })
})

describe('headings, quotes, rules and tables', () => {
  test('each is read as what it is', () => {
    expect(toBlocks('## Risk ##\nLow\n\n---\n\n> why\n> - a\n\n#123 is open')).toEqual([
      { kind: 'heading', text: 'Risk' },
      paragraph('Low'),
      { kind: 'rule' },
      { kind: 'quote', blocks: [paragraph('why'), bullets(item(paragraph('a')))] },
      paragraph('#123 is open'),
    ])
  })

  test('a table keeps its columns when a row is short or holds an escaped pipe', () => {
    expect(toBlocks('| a | b |\n|---|:-:|\n| `x \\| y` |\nafter')).toEqual([
      { kind: 'table', head: ['a', 'b'], rows: [['`x | y`', '']] },
      paragraph('after'),
    ])
    expect(toBlocks('a | b\nc | d')).toEqual([paragraph('a | b c | d')])
  })
})
