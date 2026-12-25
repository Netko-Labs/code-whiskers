import { linkOptions } from '@tanstack/react-router'
import type { ConsoleItem } from '../../../shared/console-model'
import { logPatternSearch } from '../../../telemetry'

/** Where an item is shown in full; the inbox only has its summary. */
export function itemPage(item: ConsoleItem) {
  if (item.issue) {
    return linkOptions({ to: '/console/issues/$issueId', params: { issueId: item.issue.id } })
  }
  if (item.alert) {
    return linkOptions({ to: '/console/alerts/$ruleId', params: { ruleId: item.alert.id } })
  }
  if (item.log) {
    return linkOptions({ to: '/console/live-logs', search: logPatternSearch(item.log) })
  }
  if (item.sourceId) {
    return linkOptions({ to: '/console/reviews/$reviewId', params: { reviewId: item.sourceId } })
  }
  return undefined
}
