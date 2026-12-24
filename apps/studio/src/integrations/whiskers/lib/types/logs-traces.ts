import type { z } from 'zod'
import type {
  whiskersLogPatternSchema,
  whiskersLogSchema,
  whiskersServiceSchema,
  whiskersSpanSchema,
  whiskersTraceSchema,
} from '../schemas'

export type WhiskersLog = z.infer<typeof whiskersLogSchema>
export type WhiskersTrace = z.infer<typeof whiskersTraceSchema>
export type WhiskersSpan = z.infer<typeof whiskersSpanSchema>
export type WhiskersService = z.infer<typeof whiskersServiceSchema>
export type WhiskersLogPattern = z.infer<typeof whiskersLogPatternSchema>
