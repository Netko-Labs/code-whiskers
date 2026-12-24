// A stuck provider socket must surface as a failed run, never a silent hang.
export const LLM_TIMEOUT_MS = 180_000
export const MAX_DIFF_CHARS = 60_000
// Untrusted comment bodies are data for the prompt, never unbounded.
export const REQUEST_BODY_LIMIT = 10_000
// Concurrent mention-triggered fix replies across all PRs.
export const MAX_CONCURRENT_FIXES = 3

/**
 * Paths that never get a one-click suggestion: CI entrypoints would execute the
 * committed change with repo secrets, and lockfiles/manifests can smuggle
 * install-time scripts. Those requests get prose instead.
 */
export const PROTECTED_PATH_PATTERNS: readonly RegExp[] = [
  /^\.github\//,
  /(^|\/)\.gitlab-ci\.yml$/,
  // local composite actions (`uses: ./tools/action`) execute in CI with secrets
  /(^|\/)action\.ya?ml$/,
  // attribute filters and submodule sources shape what future git/CI runs execute
  /(^|\/)\.gitattributes$/,
  /(^|\/)\.gitmodules$/,
  /(^|\/)bun\.lock(b)?$/,
  /(^|\/)package-lock\.json$/,
  /(^|\/)yarn\.lock$/,
  /(^|\/)pnpm-lock\.yaml$/,
  /(^|\/)package\.json$/,
]

export const ALREADY_FIXING =
  'A fix is already being written for this pull request. Ask again once it is posted.'
export const AT_CAPACITY = 'Other fixes are being written right now. Ask again in a few minutes.'
export const NOT_OPEN = 'This pull request is no longer open, so there is nothing to fix here.'
export const NOTHING_TO_FIX =
  'No finding is open on this pull request. Say what to change after `fix`, or reply `fix` on a review comment.'
