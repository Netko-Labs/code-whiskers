import type { SearchSchemaInput } from '@tanstack/react-router'
import type { PlatformId } from '../../../shared/project-setup'

export type SetupSearch = {
  platform?: PlatformId
}

export type SetupSearchInput = {
  platform?: string
} & SearchSchemaInput

export type ProjectSetupPageProps = {
  projectId: string
  search: SetupSearch
}
