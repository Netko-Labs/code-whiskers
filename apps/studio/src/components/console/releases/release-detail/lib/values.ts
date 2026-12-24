import type { ReleaseIssueList } from '@/integrations/whiskers'
import type { IssueListCopy } from './types'

export const ISSUE_LISTS: Record<ReleaseIssueList, IssueListCopy> = {
  new: { title: 'What it broke', empty: 'No issue was first seen in this version.' },
  regressed: {
    title: 'What it brought back',
    empty: 'Nothing that had been resolved came back in it.',
  },
  resolved: { title: 'What it fixed', empty: 'No issue was resolved with it.' },
}

export const MISSING_RELEASE =
  'No release by that version in this project. It may belong to another project, or nothing has reported it yet.'

export const TEXT_LINK = 'focus-ring rounded-sm underline-offset-4 hover:underline'

/** Inside a sentence color alone does not tell a link from the words around it. */
export const INLINE_LINK = 'focus-ring rounded-sm text-foreground underline underline-offset-4'
