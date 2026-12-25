import type { App as Studio } from '@code-whiskers/studio-api'
import type {
  AlertFireSchema,
  AlertTrigger,
  WhiskersAlertPreviewBody,
} from '@code-whiskers/studio-domain'
import type { App as Whiskers } from '@code-whiskers/whiskers-api'
import type { AlertFiring, AlertRule } from '@code-whiskers/whiskers-service'
import type { ALERT_TRIGGERS } from '../src/integrations/alerts-api/lib/schemas'
import type { Answer, Fits, Takes } from './types'

type Rules = Studio['~Routes']['api']['internal']['alert-rules']
type Preview = Whiskers['~Routes']['internal']['alerts']['preview']['post']

/**
 * The triggers the console offers, the rules the worker is given, what it says fired, and a draft it
 * tries out.
 */
export type AlertPath = [
  Fits<(typeof ALERT_TRIGGERS)[number], AlertTrigger>,
  Fits<AlertRule[], Answer<Rules['get']>>,
  Takes<typeof AlertFireSchema, Omit<AlertFiring, 'path'> & { url: string }>,
  Fits<Preview['body'], WhiskersAlertPreviewBody>,
]
