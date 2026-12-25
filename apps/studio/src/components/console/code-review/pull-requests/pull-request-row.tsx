import { IconArrowUpRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import {
  DataRow,
  DataRowLead,
  DataRowMeta,
  DataRowNote,
  DataRowTitle,
} from '@/components/shared/data-list'
import { StateRing } from '@/components/shared/status'
import { formatAge, formatDateTime } from '@/shared/format-date'
import { pullRequestUrl, slugOf } from '@/shared/github-url'
import { loopRing } from '../../shared/ring-state'
import { listedFacts, loopWords, pullTitle } from '../shared/review-model'
import { COLUMN, type PullRequestRowProps } from './lib'
import { PullRequestPlace } from './pull-request-place'
import { PullRequestRounds } from './pull-request-rounds'

/**
 * What it waits for, in the ring and in words, and how it got there. One nobody ever reviewed has no
 * page here: its row says that it leads to GitHub.
 */
export function PullRequestRow({ pull, repository, isPaused, arrival }: PullRequestRowProps) {
  const facts = listedFacts(pull)
  const words = pull.latest ? (
    loopWords(facts, pull.pushes)
  ) : (
    <span className="inline-flex items-center gap-0.5 text-muted-foreground">
      On GitHub
      <IconArrowUpRight aria-hidden className="size-[1.1em] shrink-0" stroke={1.75} />
    </span>
  )
  const age = formatAge(pull.updatedAt)

  return (
    <DataRow
      density="auto"
      render={
        pull.latest ? (
          <Link to="/console/reviews/$reviewId" params={{ reviewId: pull.latest.id }} />
        ) : (
          // biome-ignore lint/a11y/useAnchorContent: the row puts its content in
          <a href={pullRequestUrl(slugOf(pull), pull.number)} target="_blank" rel="noreferrer" />
        )
      }
    >
      {arrival && (
        <span
          key={arrival}
          aria-hidden
          className="pointer-events-none absolute inset-0 animate-highlight"
        />
      )}
      <DataRowLead>
        <StateRing {...loopRing(facts)} />
      </DataRowLead>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="flex items-baseline gap-3">
          <DataRowTitle className="flex-1">{pullTitle(pull.title, pull.number)}</DataRowTitle>
          <DataRowMeta className="@min-2xl/list:hidden">{age}</DataRowMeta>
        </span>
        <span className="flex items-baseline gap-3">
          <PullRequestPlace pull={pull} repository={repository} isPaused={isPaused} />
          <DataRowNote className="@min-2xl/list:hidden text-body leading-4">{words}</DataRowNote>
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-4 self-center @max-2xl/list:hidden">
        <DataRowNote className={COLUMN.words}>
          <span className="text-body">{words}</span>
        </DataRowNote>
        <span className={COLUMN.rounds}>
          <PullRequestRounds pull={pull} />
        </span>
        <DataRowMeta className={COLUMN.age}>
          <time dateTime={pull.updatedAt.toISOString()} title={formatDateTime(pull.updatedAt)}>
            {age}
          </time>
        </DataRowMeta>
      </span>
    </DataRow>
  )
}
