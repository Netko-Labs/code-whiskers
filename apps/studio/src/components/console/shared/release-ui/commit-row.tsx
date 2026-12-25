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
import { PersonAvatar } from '../console-ui'
import { type CommitRowProps, commitSubject, commitUrl, pullUrl, shortSha } from './lib'
import { ReviewVerdict } from './review-verdict'

/** What changed and who by, the pull request it came from with the reviewer's verdict, and when. */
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
              className={ROW_LINK}
            >
              {subject}
            </a>
          ) : (
            <span title={message}>{subject}</span>
          )
        }
        description={
          <>
            {author}
            {prNumber !== null && repository && (
              <>
                {FACT_DOT}
                <a
                  href={pullUrl(repository, prNumber)}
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
