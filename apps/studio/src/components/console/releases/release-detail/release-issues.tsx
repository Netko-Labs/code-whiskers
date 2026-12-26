import { Section } from '@/components/shared/page'
import { RELEASE_ISSUE_LISTS } from '@/integrations/whiskers'
import { issueTotalsOf, quietSentence, type ReleaseSectionProps } from './lib'
import { ReleaseIssueList } from './release-issue-list'

/** The things a release did to the project's issues, and in one line the ones it did not do. */
export function ReleaseIssues({ detail }: ReleaseSectionProps) {
  const lists = RELEASE_ISSUE_LISTS.filter((list) => issueTotalsOf(detail, list).total > 0)
  const quiet = quietSentence(RELEASE_ISSUE_LISTS.filter((list) => !lists.includes(list)))
  const note = quiet && <p className="m-0 text-pretty text-muted-foreground text-ui">{quiet}</p>

  if (lists.length === 0) return <Section title="Issues">{note}</Section>
  return (
    <>
      {lists.map((list) => (
        <ReleaseIssueList key={list} detail={detail} list={list} />
      ))}
      {note}
    </>
  )
}
