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

/** Said instead once `request_review` would be refused. */
export const FAILED_TOO_OFTEN = 'Stop: it failed too often, and a person has to look at why.'

export const NEXT_ON_VERDICT: Record<string, string> = {
  mergeable: 'Call merge_pr, or hand over with get_merge_brief.',
  needs_changes: 'Fix each blocker from get_findings, then push.',
  blocked: 'Fix each blocker from get_findings, the critical ones first, then push.',
  needs_human: 'Stop and hand over with get_merge_brief.',
}

/** The same of a layer with open ones below it, whose verdict says nothing of those. */
export const NEXT_ON_LAYER =
  'Call merge_readiness: merging it merges the open layers below it too, and each has to be ready.'

/** After a reply that whiskers answers by itself. */
export const NEXT_AFTER_REPLY = {
  disagree:
    'A checker reads the code, once a round, and answers on the thread within minutes; while a review runs, that review does. Then call get_findings: a finding that was withdrawn is gone, and the verdict has followed; one that stands says what is still missing.',
  question:
    'The answer comes on the thread within minutes, and changes no verdict. No tool here returns it: read it on GitHub, at the link under `posted`, or go on without it.',
}

export const FIXED_UNCHECKED =
  'For one that was "not checked again", though its fix is in this commit, call request_review instead.'

export const RECHECK_IF_FIXED = 'call request_review if the fix is in this commit already'

/** What a lower layer of a stack lacks, said after its number. */
export const LAYER_LACKS = {
  closed:
    'was closed and not merged, while the layer above still has its commits: reopen it, or take it out of the stack',
  draft: 'is a draft: mark it ready for review',
  review:
    'has no verdict on its newest commit: wait_for_review of that one, or review_status says why none comes',
  person: 'was handed to a person by its review: stop, and hand it over with get_merge_brief',
  fix: 'has an open blocker: fix it there (get_findings), then rebase the layers above it',
  rebase: 'has commits the layer above it lacks: rebase the stack and push it',
}
