import type { Installation } from '@/integrations/studio-api'

export type InstallationGroups = {
  approved: Installation[]
  /** Oldest first: whoever asked first has waited longest. */
  waiting: Installation[]
  ignored: Installation[]
}

export type InstallationDirectory = InstallationGroups & {
  isLoading: boolean
  isError: boolean
  retry: () => void
}
