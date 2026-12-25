export const THREAD_PAGE = 100
export const MAX_PAGES = 30

/**
 * The finding is the first comment and the only one whose reactions matter; what became of it is
 * in the last ones. Asking for reactions on every comment costs seven times the rate limit.
 */
export const THREADS_QUERY = `query($owner: String!, $repo: String!, $pr: Int!, $cursor: String, $size: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $pr) {
      reviewThreads(first: $size, after: $cursor) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id isResolved isOutdated path line originalLine
          resolvedBy { login }
          root: comments(first: 1) {
            nodes {
              author { kind: __typename login } authorAssociation body url createdAt
              commit { oid } originalCommit { oid }
              reactions(content: THUMBS_DOWN, first: 20) { nodes { createdAt user { login } } }
            }
          }
          latest: comments(last: 50) {
            nodes { author { kind: __typename login } authorAssociation body url createdAt }
          }
        }
      }
    }
  }
}`
