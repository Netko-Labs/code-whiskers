import type { SearchSchemaInput } from '@tanstack/react-router'
import type { WhiskersProject } from '@/integrations/whiskers'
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

export type SetupStepsProps = {
  project: WhiskersProject
  search: SetupSearch
}
