import type { SentencePart } from '../../rule-copy'
import { PART_INK, UNBROKEN_MAX } from './values'

export function isUnbroken(part: SentencePart): boolean {
  return Boolean(part.isValue) && part.text.length <= UNBROKEN_MAX
}

export function partInk(part: SentencePart, isQuiet: boolean): string {
  if (isQuiet) return PART_INK.word
  if (part.isMissing) return PART_INK.missing
  return part.isValue ? PART_INK.value : PART_INK.word
}
