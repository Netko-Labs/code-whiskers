import { asCode } from '../../shared/words'
import { hasUnsentLines } from '../files-diff'
import {
  COMMON_WORDS,
  MAX_LEFT_OUT_NAMES,
  MAX_NAMES_IN_LINE,
  MAX_SHOWN_CHARS,
  MAX_TOPICS,
  MENTION,
  MIN_PART_CHARS,
  MIN_TOPIC_CHARS,
  NAMED,
} from './constants'
import { isReviewable } from './plan'
import { isDeletion, oldPathOf, pathOf, readSection, sectionsOf } from './sections'
import { splitSection } from './split'
import type { AskedAbout, ChangedFile, ShownChanges, ShownFiles } from './types'

/** Lower case, and without what a sentence puts around the name of a file. */
function wordsOf(text: string): string[] {
  const words = text.toLowerCase().split(/[\s`'"‘’“”„«»,:;!?<>|=*#]+/)
  return [...new Set(words.map((word) => word.replace(/^(?:\.\/|\()+|[.)]+$/g, '')))].filter(
    Boolean,
  )
}

/** The words that can tell one file from another, without their plural. */
function topicsOf(words: string[]): string[] {
  return words
    .filter((word) => word.length >= MIN_TOPIC_CHARS)
    .filter((word) => !COMMON_WORDS.has(word) && !MENTION.test(word))
    .map((word) => (word.length > MIN_TOPIC_CHARS ? word.replace(/s$/, '') : word))
    .slice(0, MAX_TOPICS)
}

/** `src/a.ts` is called that, `a.ts`, any part of its path that ends with it, and by a link to it. */
function isNamedBy(names: string[], { files }: AskedAbout, words: string[]): boolean {
  const paths = names.map((name) => `/${name.toLowerCase()}`)
  return (
    names.some((name) => files.includes(name)) ||
    words.some((word) => paths.some((path) => path.endsWith(`/${word}`) || word.endsWith(path)))
  )
}

/** How many topics a file is about: one in its path says more than one in its lines. */
function relevanceOf(names: string[], section: string, topics: string[]): number {
  const path = names.join('\n').toLowerCase()
  const lines = section.toLowerCase()
  const count = (text: string) => topics.filter((topic) => text.includes(topic)).length
  return count(path) * 2 + count(lines)
}

function sizeOf(header: string, hunks: string[]): string {
  if (isDeletion(header)) return 'deleted'
  const signs = hunks.join('').match(/^[+-]/gm) ?? []
  const added = signs.filter((sign) => sign === '+').length
  return `+${added} −${signs.length - added}`
}

/** The changed files, those with most to do with what was asked first. */
function readFiles(diff: string, about: AskedAbout): ChangedFile[] {
  const words = wordsOf(about.text)
  const topics = topicsOf(words)
  return sectionsOf(diff)
    .map((section) => {
      const path = pathOf(section)
      const names = [path, oldPathOf(section)]
      const { header, hunks } = readSection(section)
      const isNamed = isNamedBy(names, about, words)
      return {
        path,
        section,
        entry: `- ${path} (${sizeOf(header, hunks)})\n`,
        // What is left of the code says more about a change than what is gone.
        relevance:
          (isNamed ? NAMED : relevanceOf(names, section, topics)) - (isDeletion(header) ? 0.5 : 0),
        isNamed,
        isSent: !hasUnsentLines(section),
        isReviewed: isReviewable(path, about.unreviewed),
      }
    })
    .toSorted((one, other) => other.relevance - one.relevance)
}

/** Named files come first, in part if need be; then whatever fits whole, and a part of the next. */
function fill(files: ChangedFile[], maxChars: number): ShownFiles {
  const whole = new Map<ChangedFile, string>()
  const inPart = new Map<ChangedFile, string>()
  let room = maxChars
  const isLeft = (file: ChangedFile) => !whole.has(file) && !inPart.has(file)
  const showWhole = (file: ChangedFile) => {
    if (!isLeft(file) || file.section.length > room) return
    whole.set(file, file.section)
    room -= file.section.length
  }
  const showPart = (file: ChangedFile | undefined, chars: number) => {
    if (!file || chars < MIN_PART_CHARS) return
    const [part = ''] = splitSection(file.section, Math.floor(chars)).parts
    inPart.set(file, part)
    room -= part.length
  }

  const named = files.filter(({ isNamed }) => isNamed)
  named.forEach(showWhole)
  const long = named.filter(isLeft)
  long.forEach((file, at) => {
    showPart(file, room / (long.length - at))
  })
  files.forEach(showWhole)
  showPart(files.find(isLeft), room)
  return { whole, inPart }
}

/** As many lines of the file list as `maxChars` takes. */
function listed(files: ChangedFile[], maxChars: number): Set<ChangedFile> {
  let room = maxChars
  const fitting = files.filter(({ entry }) => {
    room -= entry.length
    return room >= 0
  })
  return new Set(fitting)
}

/** Code before generated files, and as long as it is short on the pull request itself. */
function namesOf(title: string, files: ChangedFile[]): string {
  if (files.length === 0) return ''
  const sorted = files.toSorted((one, other) => Number(other.isReviewed) - Number(one.isReviewed))
  const some = sorted.slice(0, MAX_LEFT_OUT_NAMES).map(({ path }) => asCode(path))
  const more = files.length - some.length
  return `${title}: ${some.join(', ')}${more > 0 ? ` and ${more} more` : ''}.`
}

/** For whoever reads the answer: what it does not cover. Empty when everything was read. */
function noteOn(total: number, inPart: ChangedFile[], missing: ChangedFile[]): string {
  const read = total - inPart.length - missing.length
  if (read === total) return ''
  const isWorthNaming = missing.some(({ isNamed, isSent }) => isSent && !isNamed)
  const said = `Read ${read} of ${total} changed files.`
  const names = [namesOf('Not read', missing), namesOf('Only in part', inPart)].filter(Boolean)
  const hint = isWorthNaming ? 'Name a file to have it read first.' : ''
  return inPart.length + missing.length <= MAX_NAMES_IN_LINE
    ? [said, ...names, hint].filter(Boolean).join(' ')
    : `<details><summary>${said} ${hint}</summary>\n\n${names.join('\n\n')}\n</details>`
}

/**
 * What a prompt of at most `maxChars` shows of a pull request: the list of all changed files, then
 * the changes, those it is about first and the rest as far as they fit. Files the review skips are
 * read only when somebody names them.
 */
export function selectChanges(
  diff: string,
  about: AskedAbout,
  maxChars = MAX_SHOWN_CHARS,
): ShownChanges {
  const files = readFiles(diff, about)
  const list = listed(files, maxChars / 4)
  const listChars = [...list].reduce((size, { entry }) => size + entry.length, 0)
  const readable = files.filter(
    ({ isSent, isReviewed, isNamed }) => isSent && (isReviewed || isNamed),
  )
  const { whole, inPart } = fill(readable, maxChars - listChars)
  const missing = files.filter((file) => !whole.has(file) && !inPart.has(file))

  const group = (title: string, members: ChangedFile[]) => {
    const entries = members.filter((file) => list.has(file)).map(({ entry }) => entry)
    return members.length > 0 && `${title} (${members.length}):\n${entries.join('')}`
  }
  const parts = [
    group('Changed files, shown below', [...whole.keys()]),
    group('Changed files, only a part shown below', [...inPart.keys()]),
    group('Changed files, not shown', missing),
    list.size < files.length && `${files.length - list.size} of these are not listed by name.\n`,
    `Pull request diff:\n${[...whole.values(), ...inPart.values()].join('')}`,
  ]
  return {
    text: parts.filter(Boolean).join('\n'),
    note: noteOn(files.length, [...inPart.keys()], missing),
    leftOut: [...inPart.keys(), ...missing].map(({ path }) => path),
  }
}
