/** What one review used, over every slice, retry and checker run. */
export type TokenTally = {
  calls: number
  input: number
  cachedInput: number
  output: number
  reasoning: number
  turns: number
  /** Null until a provider names a price. */
  costUsd: number | null
  /** The model that checked the findings, when it is not the one that raised them. */
  verifyModel: string | null
}

export type TokenSpend = Partial<Omit<TokenTally, 'calls' | 'verifyModel'>>
