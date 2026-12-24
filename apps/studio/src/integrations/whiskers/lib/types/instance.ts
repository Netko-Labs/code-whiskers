import type { z } from 'zod'
import type { whiskersInstanceSchema } from '../schemas'

export type WhiskersInstance = z.infer<typeof whiskersInstanceSchema>
