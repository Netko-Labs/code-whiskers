import type { WhiskersProject, WhiskersProjectKey } from '@/integrations/whiskers'

export type OtlpTarget = {
  isLoading: boolean
  project: WhiskersProject | null
  key: WhiskersProjectKey | null
  origin: string
}

export type OtlpSetupProps = {
  title: string
  description: string
}
