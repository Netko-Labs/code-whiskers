import type { SectionFilters, SectionView } from '../../shared/console-model'

/** The views `/console/$section` still renders; every other page has a route of its own. */
export type SectionScreenView = Extract<SectionView, 'releases'>

export type SectionViewProps = {
  section: SectionScreenView
  tab: number
  filters: SectionFilters
}
