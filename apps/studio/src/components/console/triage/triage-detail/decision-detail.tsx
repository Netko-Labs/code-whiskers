import { Page } from '@/components/shared/page'
import { ReviewPane } from '../../code-review'
import { useViewer } from '../../shared/console-data'
import { resolveScope, useForeignOwner } from '../../shared/console-scope'
import { ItemActivity } from '../../shared/item-activity'
import {
  type DecisionDetailProps,
  isClosedSince,
  KIND_NOUN,
  logLines,
  standingOf,
  useItemNow,
} from '../lib'
import { DecisionButtons } from './decision-buttons'
import { ItemFacts } from './item-facts'
import { LogDetail } from './log-detail'
import { PaneHeader } from './pane-header'

/** A pull request or a log pattern: the decision, the evidence, and what the team said about it. */
export function DecisionDetail({ entry: listed, target }: DecisionDetailProps) {
  const item = useItemNow(listed.item)
  const entry = { ...listed, item }
  const viewerId = useViewer()?.id
  const owner = useForeignOwner(resolveScope(target.scope, undefined))
  const said = [standingOf(entry, viewerId), item.log && logLines(item.log)].filter(Boolean)

  return (
    <Page className="@container">
      <PaneHeader
        entry={entry}
        description={said.length > 0 && said.join(' ')}
        meta={<ItemFacts item={item} />}
        actions={
          !owner && !isClosedSince(item) && <DecisionButtons entry={entry} target={target} />
        }
      />
      <div className="flex flex-col gap-8 px-gutter pt-2 pb-10">
        {item.log ? (
          <LogDetail pattern={item.log} />
        ) : (
          item.sourceId && <ReviewPane key={item.sourceId} reviewId={item.sourceId} />
        )}
        <ItemActivity subject={target} noun={KIND_NOUN[item.log ? 'logs' : 'reviews']} />
      </div>
    </Page>
  )
}
