import type { ReleaseIssueList } from '@/integrations/whiskers'
import type { IssueListCopy } from './types'

/** Loudest first. `none` is what the page says of a list with nothing in it. */
export const ISSUE_LISTS: Record<ReleaseIssueList, IssueListCopy> = {
  new: { title: 'What it broke', none: 'was first seen in it' },
  regressed: { title: 'What it brought back', none: 'came back in it' },
  resolved: { title: 'What it fixed', none: 'was resolved with it' },
}

export const MISSING_RELEASE =
  'No event and no deploy has named that version, or it belongs to another project.'
