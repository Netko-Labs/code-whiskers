import type { SearchSchemaInput } from '@tanstack/react-router'
import type { AlertFiring } from '@/integrations/alerts-api'
import type { DayBand } from '@/shared/day-bands'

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
  bands: DayBand<AlertFiring>[]
  /** Everything loaded, before the missed filter. */
  total: number
  missed: number
  /** The rule in the URL by its name; null when the page shows them all. */
  ruleName: string | null
  /** Undefined while unknown. */
  hasRules: boolean | undefined
  isLoading: boolean
  isError: boolean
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

export type ActivityEmptyProps = Pick<ActivityModel, 'hasRules'>
