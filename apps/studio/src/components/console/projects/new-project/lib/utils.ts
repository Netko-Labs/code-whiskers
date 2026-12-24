import { searchText } from '../../../shared/console-routing'
import { isPlatformId } from '../../../shared/project-setup'
import type { NewProjectSearch, NewProjectSearchInput } from './types'

export const parseNewProjectSearch = (search: NewProjectSearchInput): NewProjectSearch => ({
  project: searchText(search.project),
  platform: isPlatformId(search.platform) ? search.platform : undefined,
})
