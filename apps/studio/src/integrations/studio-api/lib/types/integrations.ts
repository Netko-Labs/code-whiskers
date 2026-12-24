import type { z } from 'zod'
import type { INTEGRATION_KINDS, integrationSchema } from '../schemas'

export type Integration = z.infer<typeof integrationSchema>
export type IntegrationKind = (typeof INTEGRATION_KINDS)[number]
export type IntegrationInput = {
  installationId: number
  kind: IntegrationKind
  name: string
  url: string
}
export type IntegrationPatch = Partial<Omit<IntegrationInput, 'installationId'>>
