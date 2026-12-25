import { plural } from '../../shared/words'
import { named } from '../long-text'
import { isSilent } from './settle'
import type { PullRequestReading, ReadingGaps } from './types'

/** What would be markup, or somebody's name, in the comment these end up in. */
const MARKUP = /[`*_~<>[\]@#|]/g
const MAX_NAMED_FILES = 3
const TAKEN_FOR_OUTPUT = 'Taken for build output and not read: '

const UNREAD = {
  memory:
    'Team memory was not read: the CodeWhiskers console did not answer, so no rule, lesson or “do not flag” note was applied.',
  conventions:
    'The repository’s conventions were not read: GitHub did not answer for its CLAUDE.md and AGENTS.md.',
  conversation:
    'What people wrote on this pull request was not read in full: GitHub did not answer.',
}

function partsOf(path: string, sections: string[]): string {
  if (sections.length === 0) return `all of ${path}`
  return `${named(sections.map((title) => title.replace(MARKUP, '')))} in ${path}`
}

function outputRemark(files: string[]): string {
  const names = files.slice(0, MAX_NAMED_FILES).map((file) => `\`${file.replaceAll('`', '')}\``)
  const more = files.length - names.length
  return `${TAKEN_FOR_OUTPUT}${names.join(', ')}${more > 0 ? ` and ${more} more` : ''}.`
}

/** What the reviewer went without, one sentence each, for whoever reads the review. */
export function remarksOf(gaps: ReadingGaps): string[] {
  const { conventions, isDescriptionCut, conversation, takenForOutput } = gaps
  const left = [
    ...(conventions ?? []).map(({ path, sections }) => partsOf(path, sections)),
    isDescriptionCut && 'part of the pull request’s description',
    conversation.threads > 0 && plural(conversation.threads, 'open conversation'),
    conversation.comments > 0 && plural(conversation.comments, 'older comment'),
    gaps.liveErrors > 0 && `${plural(gaps.liveErrors, 'live error')} in the changed files`,
  ].filter(Boolean)
  return [
    gaps.isMemoryUnread && UNREAD.memory,
    conventions === null && UNREAD.conventions,
    conversation.isUnread && UNREAD.conversation,
    left.length > 0 && `Left out of what the reviewer was told: ${left.join('; ')}.`,
    takenForOutput.length > 0 && outputRemark(takenForOutput),
  ].filter((remark) => typeof remark === 'string')
}

/**
 * What the reviewer went without, here and wherever it read what this round rests on: a push that
 * left nothing to read, and a change that was read before `sameAs`, rest on the review before. Which
 * files nobody opens is told of the pull request as it is now.
 */
export function remarksOn(read: PullRequestReading, sameAs?: string): string[] {
  if (!isSilent(read) && !sameAs) return read.remarks
  const isOnFiles = (remark: string) => remark.startsWith(TAKEN_FOR_OUTPUT)
  const before = (read.previous?.review.remarks ?? []).filter((remark) => !isOnFiles(remark))
  const here = isSilent(read) ? read.remarks.filter(isOnFiles) : read.remarks
  return [...new Set([...before, ...here])]
}
