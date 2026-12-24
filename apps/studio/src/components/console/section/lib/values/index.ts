import type { SectionDefinition } from '../../../shared/console-model'
import type { TableSectionView } from '../types'
import { INTEGRATIONS_SECTION, RELEASES_SECTION } from './empty-sections'

export { INTEGRATIONS_SECTION, RELEASES_SECTION }

export const SECTIONS: Record<TableSectionView, SectionDefinition> = {
  releases: RELEASES_SECTION,
  integrations: INTEGRATIONS_SECTION,
}

export const SECTION_VIEWS = Object.keys(SECTIONS) as TableSectionView[]
