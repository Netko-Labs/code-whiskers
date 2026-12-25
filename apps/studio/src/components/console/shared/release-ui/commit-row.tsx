import { cn } from '@code-whiskers/ui/lib/utils'
import {
  DataRow,
  DataRowLead,
  DataRowMeta,
  DataRowText,
  ROW_CONTROL,
  ROW_LINK,
} from '@/components/shared/data-list'
import { QUIET_LINK } from '@/components/shared/text-link'
import { FACT_DOT } from '@/shared/facts'
import { formatAge, formatDateTime } from '@/shared/format-date'
import { commitUrl, pullRequestUrl, shortSha } from '@/shared/github-url'
import { PersonAvatar } from '../console-ui'
import { type CommitRowProps, commitSubject } from './lib'
import { ReviewVerdict } from './review-verdict'

/** Room above, so the link's own box is 24px and keeps clear of the pull request's below. */
const SUBJECT_LINK = cn(ROW_LINK, 'pt-2')

/** What changed, in which commit and who by, its pull request with the reviewer's verdict, and when. */
export function CommitRow({ commit, repository, children }: CommitRowProps) {
  const { sha, message, prNumber, review, committedAt } = commit
  const author = commit.authorLogin ?? commit.authorName
  const subject = commitSubject(message, repository ? prNumber : null)

  return (
    <DataRow className={cn(!repository && 'hover:bg-transparent')}>
      <DataRowLead>
        <PersonAvatar name={author} image={commit.authorAvatar} size="xs" />
      </DataRowLead>
      <DataRowText
        isWhole
        title={
          repository ? (
            <a
              href={commitUrl(repository, sha)}
              target="_blank"
              rel="noreferrer"
              title={message}
              className={SUBJECT_LINK}
            >
              {subject}
            </a>
          ) : (
            <span title={message}>{subject}</span>
          )
        }
        description={
          <>
            <span className="@min-2xl/list:hidden">
              <span className="font-mono">{shortSha(sha)}</span>
              {FACT_DOT}
            </span>
            {author}
            {prNumber !== null && repository && (
              <>
                {FACT_DOT}
                <a
                  href={pullRequestUrl(repository, prNumber)}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(ROW_CONTROL, QUIET_LINK)}
                >
                  #{prNumber}
                </a>
              </>
            )}
            {review && (
              <>
                {FACT_DOT}
                <ReviewVerdict review={review} />
              </>
            )}
            {children && (
              <>
                {FACT_DOT}
                {children}
              </>
            )}
          </>
        }
      />
      <DataRowMeta isOptional>{shortSha(sha)}</DataRowMeta>
      <DataRowMeta className="w-9 text-right">
        <time dateTime={committedAt.toISOString()} title={formatDateTime(committedAt)}>
          {formatAge(committedAt)}
        </time>
      </DataRowMeta>
    </DataRow>
  )
}
