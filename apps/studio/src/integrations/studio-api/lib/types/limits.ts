import type { z } from 'zod'
import type { limitsRecordSchema } from '../schemas'

export type LimitsRecord = z.infer<typeof limitsRecordSchema>
export type {
  LimitName,
  LimitOrigin,
  Limits,
  ReviewerOrigins,
  SettingOrigin,
} from '@code-whiskers/studio-domain'
