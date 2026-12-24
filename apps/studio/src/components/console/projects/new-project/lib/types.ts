import type { SearchSchemaInput } from '@tanstack/react-router'
import type { PlatformId, RepositoryChoice } from '../../../shared/project-setup'

/** An address from when creating and setting up shared one page still names its project. */
export type NewProjectSearch = {
  project?: string
  platform?: PlatformId
}

export type NewProjectSearchInput = {
  project?: string
  platform?: string
} & SearchSchemaInput

export type ProjectDraftFields = {
  /** `null` until someone types: the name then follows the repository. */
  name: string | null
  repository: string
  isTried: boolean
}

export type ProjectDraft = {
  name: string
  repository: string
  repositories: RepositoryChoice
  nameError: string | null
  /** Why the last try created nothing. */
  failure: string | null
  isPending: boolean
  setName: (name: string) => void
  setRepository: (repository: string) => void
  create: () => void
}
