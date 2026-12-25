export const TRIAGE_ITEM_KINDS = ['issue', 'review', 'log', 'finding'] as const
export const TRIAGE_STATUSES = ['open', 'resolved', 'archived', 'snoozed', 'dismissed'] as const
export const TRIAGE_ACTIVITY_KINDS = [
  'resolved',
  'unresolved',
  'archived',
  'regressed',
  'unarchived',
  'assigned',
  'commented',
  'done',
  'snoozed',
  'moved_back',
] as const
