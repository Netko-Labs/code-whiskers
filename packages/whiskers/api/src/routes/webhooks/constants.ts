export const REVIEWED_ACTIONS = new Set(['opened', 'synchronize', 'reopened', 'ready_for_review'])
export const CHECK_EVENTS = new Set(['check_run', 'check_suite'])
export const MENTION_EVENTS = new Set(['issue_comment', 'pull_request_review_comment'])
export const THREAD_ACTIONS = new Set(['resolved', 'unresolved'])
// GitHub shows the answer to a delivery in the App's settings, where a silent bot is looked into.
export const ONLY_INSIDERS = 'only people who may write to the repository are answered'
export const NO_JSON = 'this is no JSON: the App has to send its webhook as application/json'
