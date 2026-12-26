import type { PullRequest } from './pull-request'

/** What GitHub says of two commits: the base branch and the head, or an earlier head and this one. */
export function comparisonOf(pull: PullRequest, { basehead, mediaType }: Record<string, unknown>) {
  const [from = ''] = String(basehead).split('...')
  if (mediaType && from === 'base000') return pull.diff
  if (mediaType) return pull.deltaSince[from] ?? pull.delta
  return {
    status: pull.isRewritten ? 'diverged' : 'ahead',
    files: pull.changedSince.map((filename) => ({ filename })),
    commits: [{ parents: pull.hasMerge ? [{}, {}] : [{}] }],
    total_commits: 1,
  }
}
