import { useState } from 'react'
import { Section } from '@/components/shared/page'
import { plural } from '../../shared/issue-lifecycle'
import {
  crumbView,
  type EventProps,
  errorInstantOf,
  firstShown,
  lastCrumbOf,
  RECENT_CRUMBS,
} from '../lib'
import { ShowMore } from '../shared/show-more'
import { CrumbRow } from './crumb-row'

/** What led up to it, as one line in time that ends in the event. */
export function EventBreadcrumbs({ event }: EventProps) {
  const [isWhole, setWhole] = useState(false)
  const at = errorInstantOf(event)
  const { breadcrumbs, totalBreadcrumbs = breadcrumbs.length } = event
  const shown = isWhole
    ? breadcrumbs
    : breadcrumbs.slice(-firstShown(breadcrumbs.length, RECENT_CRUMBS))
  const folded = breadcrumbs.length - shown.length
  const cut = totalBreadcrumbs - breadcrumbs.length

  return (
    <Section title="Breadcrumbs">
      <div className="flex flex-col">
        {isWhole && cut > 0 && (
          <p className="m-0 pb-2 text-2xs text-muted-foreground">
            {plural(cut, 'earlier breadcrumb')} not shown
          </p>
        )}
        <ShowMore count={folded} what="earlier" onShow={() => setWhole(true)} />
        <ol className="m-0 grid list-none grid-cols-[52px_12px_minmax(0,1fr)] gap-x-3 p-0 @2xl:grid-cols-[60px_12px_fit-content(128px)_minmax(0,1fr)]">
          {shown.map((crumb, index) => (
            <CrumbRow key={index} crumb={crumbView(crumb, at)} />
          ))}
          <CrumbRow isEnd crumb={lastCrumbOf(event)} />
        </ol>
      </div>
    </Section>
  )
}
