import { isPlatformId } from '../../../shared/project-setup'
import type { SetupSearch, SetupSearchInput } from './types'

export const parseSetupSearch = (search: SetupSearchInput): SetupSearch => ({
  platform: isPlatformId(search.platform) ? search.platform : undefined,
})
