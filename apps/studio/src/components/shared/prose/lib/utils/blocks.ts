import type { BlockReader, ListMark, ProseBlock, ProseItem } from '../types'

/** Deeper than anybody nests on purpose; past it a line stays as it was written. */
const MAX_DEPTH = 6
const TAB_COLUMNS = 4

// The lookahead keeps a line of a hundred thousand tildes from being read a hundred thousand times.
const FENCE = /^\s*(`{3,}|~{3,}(?!~))[^`]*$/
const FENCE_END = /^(?:`{3,}|~{3,})$/
const HEADING = /^ {0,3}#{1,6}(?:\s+|$)/
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/
const QUOTE = /^ {0,3}> ?/
const MARK = /^\s*([-*+•]|(\d{1,9})[.)])(?:(\s+)(\S.*))?\s*$/
const TASK = /^\[([ xX])\]\s+(?=\S)/
const TABLE_RULE = /^[\s|:-]+$/
const CELL_RULE = /^:?-+:?$/

function indentOf(line: string): number {
  let columns = 0
  for (const char of line) {
    if (char !== ' ' && char !== '\t') break
    columns += char === '\t' ? TAB_COLUMNS : 1
  }
  return columns
}

function dedent(line: string, columns: number): string {
  let left = columns
  let at = 0
  while (left > 0 && /[ \t]/.test(line.charAt(at))) {
    left -= line.charAt(at) === '\t' ? TAB_COLUMNS : 1
    at += 1
  }
  return line.slice(at)
}

const isBlank = (line = '') => line.trim() === ''

function markOf(line: string): ListMark | null {
  const match = MARK.exec(line)
  if (!match || RULE.test(line)) return null
  const [, marker = '', number, gap = ' ', text = ''] = match
  const indent = indentOf(line)
  return {
    indent,
    offset: indent + marker.length + Math.min(gap.length, TAB_COLUMNS),
    isOrdered: number !== undefined,
    number: Number(number ?? 1),
    text,
  }
}

function cellsOf(line: string): string[] {
  const row = line.trim().replace(/^\|/, '')
  const cells = (row.endsWith('|') ? row.slice(0, -1) : row).split(/(?<!\\)\|/)
  return cells.map((cell) => cell.trim().replaceAll('\\|', '|'))
}

function tableHeadAt(lines: string[], at: number): string[] | null {
  const [head = '', rule = ''] = lines.slice(at, at + 2)
  if (!head.includes('|') || !TABLE_RULE.test(rule)) return null
  const names = cellsOf(head)
  const rules = cellsOf(rule)
  const isTable = rules.length === names.length && rules.every((cell) => CELL_RULE.test(cell))
  return isTable ? names : null
}

/** Whether a line ends the paragraph above it. "2026. That was late." does not start a list. */
function startsBlock(lines: string[], at: number): boolean {
  const line = lines[at] ?? ''
  if ([FENCE, HEADING, RULE, QUOTE].some((pattern) => pattern.test(line))) return true
  const mark = markOf(line)
  if (mark) return mark.text !== '' && mark.number === 1
  return tableHeadAt(lines, at) !== null
}

const readBlank: BlockReader = (lines, at) =>
  isBlank(lines[at]) ? { block: null, next: at + 1 } : null

const readFence: BlockReader = (lines, at) => {
  const first = lines[at] ?? ''
  const fence = FENCE.exec(first)?.[1]
  if (!fence) return null
  const isEnd = (line: string) => FENCE_END.test(line.trim()) && line.trim().startsWith(fence)
  let next = at + 1
  while (next < lines.length && !isEnd(lines[next] ?? '')) next += 1
  const indent = indentOf(first)
  const code = lines.slice(at + 1, next).map((line) => dedent(line, indent))
  const text = code.join('\n')
  return { block: isBlank(text) ? null : { kind: 'code', text }, next: next + 1 }
}

const readHeading: BlockReader = (lines, at) => {
  const line = lines[at] ?? ''
  if (!HEADING.test(line)) return null
  const text = line
    .replace(HEADING, '')
    .trim()
    .replace(/(?:^|\s)#+$/, '')
    .trim()
  return { block: text ? { kind: 'heading', text } : null, next: at + 1 }
}

const readRule: BlockReader = (lines, at) =>
  RULE.test(lines[at] ?? '') ? { block: { kind: 'rule' }, next: at + 1 } : null

const readQuote: BlockReader = (lines, at, depth) => {
  if (depth >= MAX_DEPTH || !QUOTE.test(lines[at] ?? '')) return null
  const quoted: string[] = []
  let next = at
  for (; next < lines.length; next += 1) {
    const line = lines[next] ?? ''
    if (!QUOTE.test(line) && (isBlank(line) || startsBlock(lines, next))) break
    quoted.push(line.replace(QUOTE, ''))
  }
  return { block: { kind: 'quote', blocks: readBlocks(quoted, depth + 1) }, next }
}

const readTable: BlockReader = (lines, at) => {
  const head = tableHeadAt(lines, at)
  if (!head) return null
  const rows: string[][] = []
  let next = at + 2
  for (; next < lines.length && lines[next]?.includes('|'); next += 1) {
    const cells = cellsOf(lines[next] ?? '')
    rows.push(head.map((_, column) => cells[column] ?? ''))
  }
  return { block: { kind: 'table', head, rows }, next }
}

function toItem(lines: string[], depth: number): ProseItem {
  const [first = '', ...rest] = lines
  const task = TASK.exec(first)
  return {
    isDone: task ? task[1] !== ' ' : null,
    blocks: readBlocks([first.replace(TASK, ''), ...rest], depth),
  }
}

const readList: BlockReader = (lines, at, depth) => {
  const first = markOf(lines[at] ?? '')
  if (!first || depth >= MAX_DEPTH) return null
  const items: string[][] = [[first.text]]
  let mark = first
  let next = at + 1
  for (; next < lines.length; next += 1) {
    const line = lines[next] ?? ''
    const own = items.at(-1) ?? []
    if (isBlank(line)) own.push('')
    // Two columns are enough: under `1. ` a nested item is as often two in as three.
    else if (indentOf(line) >= mark.indent + 2) own.push(dedent(line, mark.offset))
    else {
      const sibling = markOf(line)
      if (sibling?.isOrdered === first.isOrdered) {
        mark = sibling
        items.push([sibling.text])
      } else if (own.at(-1) !== '' && !startsBlock(lines, next)) own.push(line)
      else break
    }
  }
  return {
    block: {
      kind: 'list',
      items: items.map((own) => toItem(own, depth + 1)),
      isOrdered: first.isOrdered,
      start: first.number,
    },
    next,
  }
}

const readParagraph: BlockReader = (lines, at) => {
  let next = at + 1
  while (next < lines.length && !isBlank(lines[next]) && !startsBlock(lines, next)) next += 1
  const text = lines.slice(at, next).map((line) => line.trim())
  return { block: { kind: 'paragraph', text: text.join(' ') }, next }
}

/** The first that knows the line reads it; a paragraph knows them all. */
const READERS = [
  readBlank,
  readFence,
  readHeading,
  readRule,
  readQuote,
  readTable,
  readList,
  readParagraph,
]

function readBlocks(lines: string[], depth: number): ProseBlock[] {
  const blocks: ProseBlock[] = []
  let at = 0
  while (at < lines.length) {
    for (const reader of READERS) {
      const read = reader(lines, at, depth)
      if (!read) continue
      if (read.block) blocks.push(read.block)
      at = read.next
      break
    }
  }
  return blocks
}

export function toBlocks(markdown: string): ProseBlock[] {
  return readBlocks(markdown.split(/\r\n?|\n/), 0)
}
