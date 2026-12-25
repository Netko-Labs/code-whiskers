import { named } from '../long-text'
import type { ReadingGaps } from './types'

/** What would be markup, or somebody's name, in the comment these end up in. */
const MARKUP = /[`*_~<>[\]@#|]/g

const UNREAD = {
  memory:
    'Team memory was not read: the CodeWhiskers console did not answer, so no rule, lesson or “do not flag” note was applied.',
  conventions:
    'The repository’s conventions were not read: GitHub did not answer for its CLAUDE.md and AGENTS.md.',
  conversation:
    'What people wrote on this pull request was not read in full: GitHub did not answer.',
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

function partsOf(path: string, sections: string[]): string {
  if (sections.length === 0) return `all of ${path}`
  return `${named(sections.map((title) => title.replace(MARKUP, '')))} in ${path}`
}

/** What the reviewer went without, one sentence each, for whoever reads the review. */
export function remarksOf(gaps: ReadingGaps): string[] {
  const { conventions, isDescriptionCut, conversation } = gaps
  const left = [
    ...(conventions ?? []).map(({ path, sections }) => partsOf(path, sections)),
    isDescriptionCut && 'part of the pull request’s description',
    conversation.threads > 0 && plural(conversation.threads, 'open conversation'),
    conversation.comments > 0 && plural(conversation.comments, 'older comment'),
  ].filter(Boolean)
  return [
    gaps.isMemoryUnread && UNREAD.memory,
    conventions === null && UNREAD.conventions,
    conversation.isUnread && UNREAD.conversation,
    left.length > 0 && `Left out of what the reviewer was told: ${left.join('; ')}.`,
  ].filter((remark) => typeof remark === 'string')
}
