export const CONVENTION_NAMES = new Set(['CLAUDE.md', 'AGENTS.md'])
/** Rides in front of every chunk, so it has a limit; the conventions of a large monorepo fit. */
export const BUDGET_CHARS = 32_000
/** A truncated tree falls back to asking for each candidate path; bounded, shallowest first. */
export const MAX_PROBED_DIRS = 8
/** Read of each kind: files above the changed ones, root first, and files those import. */
export const MAX_FILES = 16
/** An imported file may import others: as far as Claude Code follows them. */
export const MAX_IMPORT_HOPS = 5
export const IMPORT = /(?:^|\s)@((?:\.{1,2}\/)?[\w-][\w./-]*\.md)\b/g
