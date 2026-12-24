export const REVIEWED_ACTIONS = new Set(['opened', 'synchronize', 'reopened', 'ready_for_review'])
export const CHECK_EVENTS = new Set(['check_run', 'check_suite'])
export const MENTION_EVENTS = new Set(['issue_comment', 'pull_request_review_comment'])
// Fix replies spend money — only repo insiders may trigger them.
export const TRUSTED_ASSOCIATIONS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])
