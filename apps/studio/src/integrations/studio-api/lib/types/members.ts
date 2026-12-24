import type { z } from 'zod'
import type { memberSchema, viewerSchema } from '../schemas'

export type Viewer = z.infer<typeof viewerSchema>
export type Member = z.infer<typeof memberSchema>
