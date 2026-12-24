import type { z } from 'zod'
import type {
  whiskersProjectKeySchema,
  whiskersProjectSchema,
  whiskersTestEventSchema,
} from '../schemas'

export type WhiskersProject = z.infer<typeof whiskersProjectSchema>
export type WhiskersProjectKey = z.infer<typeof whiskersProjectKeySchema>
export type WhiskersTestEvent = z.infer<typeof whiskersTestEventSchema>
export type ProjectPatch = { name?: string; repository?: string | null }
export type ProjectKeyPatch = { label?: string; isEnabled?: boolean }
export type WhiskersMethod = 'POST' | 'PATCH' | 'DELETE'

/** Project ids to read from; undefined reads every project, empty reads none. */
export type ProjectScope = string[] | undefined
