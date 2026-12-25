import type { StudioReviewer } from '@code-whiskers/whiskers-domain'

const INHERITS: StudioReviewer['settings'] = {
  provider: null,
  model: null,
  verifyModel: null,
  mentionProvider: null,
  mentionModel: null,
  effort: null,
  maxTurns: null,
  maxBudgetUsd: null,
}

/** What the console says about the reviewer; whatever is not said comes from the env. */
export const studioReviewer = (
  settings: Partial<StudioReviewer['settings']>,
  credentials: Record<string, string> = {},
): StudioReviewer => ({ settings: { ...INHERITS, ...settings }, credentials })
