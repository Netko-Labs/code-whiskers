/** Why a model or GitHub gave nothing, by what a person can do about it. */
export type FailureKind =
  | 'slow'
  | 'busy'
  | 'limited'
  | 'key'
  | 'credit'
  | 'forbidden'
  | 'refused'
  | 'unreadable'
  | 'github_down'
  | 'github_refused'
  | 'unknown'
