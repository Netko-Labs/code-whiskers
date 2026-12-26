import type { SearchSchemaInput } from '@tanstack/react-router'
import type { AlertFiring } from '@/integrations/alerts-api'
import type { DayBand } from '@/shared/day-bands'
import type { ConsoleScope } from '../../../shared/console-scope'

export type ActivitySearch = {
  /** One rule's firings only. */
  rule?: string
  /** `1` keeps the alerts somebody still has not got. */
  missed?: '1'
}

export type ActivitySearchInput = {
  rule?: string
  missed?: string | number
} & SearchSchemaInput

export type ActivityPageProps = {
  search: ActivitySearch
}

export type ActivityModel = {
  scope: ConsoleScope
  bands: DayBand<AlertFiring>[]
  /** Everything loaded, before the missed filter. */
  total: number
  missed: number | undefined
  isForeign: boolean
  /** The rule in the URL by its name; null when the page shows them all. */
  ruleName: string | null
  /** False once it is known that there is no organization, whose rules send the alerts. */
  isConnected: boolean
  /** Whether any rule watches the scope; undefined while unknown. */
  hasRules: boolean | undefined
  /** There is no rule anywhere. */
  isFirstRun: boolean
  isLoading: boolean
  /** What is missing to say what was sent; null when nothing is. */
  failed: 'Activity' | 'Projects' | 'Your organizations' | null
  retry: () => void
}

export type ActivityListProps = {
  model: ActivityModel
  isFiltered: boolean
}

export type ActivityFiltersProps = {
  model: ActivityModel
  search: ActivitySearch
}

export type ActivityEmptyProps = Pick<ActivityModel, 'scope' | 'hasRules' | 'isFirstRun'>
