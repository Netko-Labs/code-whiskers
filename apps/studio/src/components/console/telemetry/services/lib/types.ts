import type { ReactNode } from 'react'
import type {
  WhiskersServicePoint,
  WhiskersServiceStats,
  WhiskersServiceStatsPage,
  WindowSpec,
} from '@/integrations/whiskers'
import type { ListSearch } from '../../../shared/list-search'
import type { RangeSearch } from '../../shared/telemetry-time'
import type { LaneScale, TimeColumns, TimeCursor } from '../../shared/time-chart'

/** `failing` is where the page starts, so the URL never says it. */
export type ServiceSort = 'failing' | 'busiest' | 'slowest' | 'name'

export type ServicesSearch = RangeSearch &
  ListSearch & {
    environment?: string
    sort?: Exclude<ServiceSort, 'failing'>
  }

/** What a service's row passes on: its page's own order and search words mean nothing elsewhere. */
export type ServicesWindow = Omit<ServicesSearch, 'sort' | 'q'>

export type ServicesPageProps = {
  search: ServicesSearch
}

export type ServicesState = {
  search: ServicesSearch
  window: WindowSpec
  page: WhiskersServiceStatsPage | undefined
  isPending: boolean
  isError: boolean
  /** Still the services of the previous window or environment. */
  isStale: boolean
  update: (patch: Partial<ServicesSearch>) => void
  retry: () => void
}

/** The highest column of any service: what a full-height mark stands for all the way down. */
export type ServiceScales = {
  requests: number
  /** Cut where a few columns are so slow that the rest would lie flat. */
  p95Ms: LaneScale
  logs: number
}

/** What a service did in the time its numbers are read for. */
export type ServiceReading = Pick<
  WhiskersServicePoint,
  'requests' | 'errors' | 'p95Ms' | 'logs' | 'logErrors'
> & {
  lengthMs: number
}

export type ServicesToolbarProps = {
  state: ServicesState
  needle: string
  onNeedle: (needle: string) => void
}

export type ServicesTableProps = {
  state: ServicesState
  page: WhiskersServiceStatsPage
  /** Those the search box lets through, in the order to show them. */
  services: WhiskersServiceStats[]
}

export type ServicesHeaderProps = {
  /** Unknown while the services are on their way. */
  scales?: ServiceScales
  /** The time the numbers are from. */
  children: ReactNode
}

export type ServicesSkeletonProps = Pick<ServicesState, 'search'>

export type ServiceRowProps = {
  service: WhiskersServiceStats
  scales: ServiceScales
  columns: TimeColumns
  cursor: TimeCursor
  search: ServicesSearch
}

export type ServiceIdentityProps = {
  service: WhiskersServiceStats
  link: ServiceLink
}

export type ServiceRun = WhiskersServiceStats['runs'][number]

export type ServiceRunsProps = {
  runs: ServiceRun[]
}

export type RunsInRow = {
  shown: ServiceRun[]
  more: ServiceRun[]
}

/** This service, in this window and environment: what every number of its row links with. */
type ServiceLink = ServicesWindow & {
  service: string
}

export type ServiceCellProps = {
  service: WhiskersServiceStats
  reading: ServiceReading
  /** What a full-height mark stands for. */
  peak: number
  columns: TimeColumns
  cursor: TimeCursor
  link: ServiceLink
}

export type ServiceMetricProps = {
  /** The numbers, each a way to what it was counted from. */
  figures: ReactNode
  columns: TimeColumns
  cursor: TimeCursor
  children: ReactNode
}

export type MetricFigureProps = {
  value: string
  /** What the number counts; a rate has it in its unit. */
  word?: string
  isFailed?: boolean
}

export type MetricAbsentProps = {
  children: ReactNode
}
