import { useState } from 'react'
import { DataList } from '@/components/shared/data-list'
import { Section } from '@/components/shared/page'
import { countOf, formatInteger } from '@/components/shared/stats'
import { useMinute } from '@/shared/format-date'
import { firstShown, ShowMore } from '../../../shared/show-more'
import { isOver } from '../../shared/review-model'
import { type ReviewThreadProps, ROUNDS_SHOWN } from '../lib'
import { RoundRow } from './round-row'

/** The way it went, newest first; each opens the page as it was then. */
export function ReviewRounds({ thread }: ReviewThreadProps) {
  const { rounds, selected, facts, total } = thread
  const [isWhole, setWhole] = useState(false)
  useMinute()
  const shown = isWhole ? rounds : rounds.slice(0, firstShown(rounds.length, ROUNDS_SHOWN))
  const isCut = total > rounds.length

  return (
    <Section
      title="Rounds"
      actions={
        <span className="text-2xs text-muted-foreground tabular-nums">
          {isCut && `The newest ${formatInteger(rounds.length)} of `}
          {countOf(total, 'review')}
        </span>
      }
    >
      <DataList label="Rounds" isInset isAnimated={false}>
        {shown.map((line) => (
          <RoundRow
            key={line.review.id}
            line={line}
            isSelected={line.review.id === selected.id}
            isStanding={!isOver(facts) && line.review.id === facts.review?.id}
          />
        ))}
      </DataList>
      <ShowMore count={rounds.length - shown.length} what="earlier" onShow={() => setWhole(true)} />
    </Section>
  )
}
