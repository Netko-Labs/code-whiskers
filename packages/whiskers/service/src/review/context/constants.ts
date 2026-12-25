/**
 * Characters for each part of the account, which rides in front of every chunk. Each has its own,
 * so a long talk or a pile of settled threads never pushes out what is still open.
 */
export const ROOM = { pressing: 4_000, threads: 1_200, people: 2_400, settled: 800 } as const
/** How much of somebody's words is quoted; more where the finding is still argued about. */
export const MAX_WORDS_CHARS = 200
export const MAX_ARGUMENT_CHARS = 600
export const MAX_TITLE_CHARS = 160
export const BLOCKING_STATES: ReadonlySet<string> = new Set(['CHANGES_REQUESTED'])
export const AGENT_SAYS = { disagree: 'disagreed', fixed: 'says fixed', question: 'asked' } as const
