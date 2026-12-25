import { Section } from '@/components/shared/page'
import { CodeText } from '@/components/shared/prose'
import { UnreadFiles } from '../../shared/unread-files'
import { ChangeLines } from '../change-lines'
import { changeLines, type ReviewRailProps } from '../lib'
import { ReviewNotes } from './review-notes'
import { ReviewRounds } from './review-rounds'
import { RunLine } from './run-line'

/** Around the findings: how it got here, what the change is, and what the reviewer went by. */
export function ReviewRail({ thread, isUnreadTold, isBriefShown }: ReviewRailProps) {
  const { basis } = thread
  const lines = changeLines(thread)

  return (
    <aside aria-label="Around this pull request" className="flex min-w-0 flex-col gap-8">
      {!isUnreadTold && <UnreadFiles thread={thread} />}
      <ReviewRounds thread={thread} />
      {!isBriefShown && lines.length > 0 && (
        <Section title="What it changes">
          <ChangeLines lines={lines} />
        </Section>
      )}
      {!isBriefShown && !!basis?.remarks?.length && (
        <Section title="Reviewed without">
          {basis.remarks.map((remark) => (
            <p key={remark} className="m-0 text-pretty text-body text-ui">
              <CodeText>{remark}</CodeText>
            </p>
          ))}
        </Section>
      )}
      {basis && <ReviewNotes review={basis} isSkippedTold={isBriefShown} />}
      {basis && <RunLine review={basis} />}
    </aside>
  )
}
