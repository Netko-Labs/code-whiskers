import { cn } from '@code-whiskers/ui/lib/utils'
import { Link } from '@tanstack/react-router'
import { CodeText } from '@/components/shared/prose'
import { StateRing } from '@/components/shared/status'
import { QUIET_LINK } from '@/components/shared/text-link'
import { FilePath } from '../../../shared/file-path'
import { findingRing } from '../../../shared/ring-state'
import { pullTitle } from '../../shared/review-model'
import { fileIn, PULL_STATE_WORDS, type PullRequestFindingsProps } from '../lib'

export function PullRequestFindings({ pull, directory }: PullRequestFindingsProps) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <span className="flex min-w-0 items-baseline gap-2">
        <Link
          to="/console/reviews/$reviewId"
          params={{ reviewId: pull.reviewId }}
          className={cn(QUIET_LINK, 'min-w-0 text-pretty font-medium text-ui')}
        >
          {pullTitle(pull.title, pull.number)}{' '}
          <span className="font-mono font-normal text-2xs text-muted-foreground">
            #{pull.number}
          </span>
        </Link>
        {pull.state && (
          <span className="shrink-0 text-2xs text-muted-foreground">
            {PULL_STATE_WORDS[pull.state]}
          </span>
        )}
      </span>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {pull.findings.map(({ id, severity, title, file, line, isOpen }) => {
          const ring = findingRing({ severity, status: isOpen ? 'open' : 'fixed' })
          return (
            <li
              key={id}
              className="flex min-w-0 items-baseline gap-2 text-ui @max-2xl/list:flex-wrap @max-2xl/list:gap-y-0"
            >
              <StateRing
                {...ring}
                label={isOpen ? `Open, ${severity}` : `Settled, ${severity}`}
                size="sm"
                className="translate-y-px"
              />
              <span
                className={cn(
                  'min-w-0 flex-1 text-pretty',
                  isOpen ? 'text-body' : 'text-muted-foreground',
                )}
              >
                <CodeText>{title}</CodeText>
              </span>
              <FilePath
                file={fileIn(directory, file)}
                line={line}
                className="max-w-[40%] shrink-0 @max-2xl/list:max-w-full @max-2xl/list:basis-full @max-2xl/list:pl-5"
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
