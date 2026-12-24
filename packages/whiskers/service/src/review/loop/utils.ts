import { type LlmFinding, LlmFindingSchema } from '@code-whiskers/whiskers-domain'

export function textOrNull(text: string | null | undefined): string | null {
  return text?.trim() || null
}

/** The database and GitHub hold it as text; anything the reviewer does not know reads as a bug. */
export function categoryOf(value: string | undefined): LlmFinding['category'] {
  return LlmFindingSchema.shape.category.parse(value)
}
