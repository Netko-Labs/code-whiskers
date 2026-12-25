import type { LoopState } from '@code-whiskers/studio-domain'

/** Said of the newest push: "abc1234 is being reviewed". */
export const STANDING: Record<LoopState, string> = {
  none: 'has not been reviewed yet',
  queued: 'is waiting for its review',
  running: 'is being reviewed',
  completed: 'is reviewed',
  failed: 'could not be reviewed',
  superseded: 'was replaced by a newer push',
  paused: 'will not be reviewed, because reviews are paused for this repository',
  closed: 'belongs to a closed pull request',
}

/** What the agent does next; a finished review is answered by its verdict instead. */
export const NEXT_IN_STATE: Record<Exclude<LoopState, 'completed'>, string> = {
  none: 'A push starts its review by itself, within seconds: call wait_for_review.',
  queued: 'Call wait_for_review.',
  running: 'Call wait_for_review.',
  failed:
    'Call request_review once, then wait_for_review; if it fails again, hand over to a person.',
  superseded: 'Call wait_for_review with the newest commit.',
  paused: 'Stop: a person resumes reviews in CodeWhiskers, under Repositories.',
  closed: 'Stop: nothing is left to review.',
}

export const NEXT_ON_VERDICT: Record<string, string> = {
  mergeable: 'Call merge_pr, or hand over with get_merge_brief.',
  needs_changes: 'Fix each blocker from get_findings, then push.',
  blocked: 'Fix each blocker from get_findings, the critical ones first, then push.',
  needs_human: 'Stop and hand over with get_merge_brief.',
}

/** Once the review handed a pull request to a person, `request_review` is refused. */
export const PERSON_MAY_ASK =
  'a person can ask for another review on GitHub (@code-whiskers review)'
