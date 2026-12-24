import type { z } from 'zod'
import type { whiskersEventDetailSchema, whiskersIssueEventSummarySchema } from '../schemas'

export type WhiskersIssueEventSummary = z.infer<typeof whiskersIssueEventSummarySchema>
export type WhiskersEventDetail = z.infer<typeof whiskersEventDetailSchema>
/** The thrown error comes first, then each cause; frames start at the one that threw. */
export type WhiskersEventException = WhiskersEventDetail['exceptions'][number]
export type WhiskersEventFrame = WhiskersEventDetail['frames'][number]
export type WhiskersEventCrumb = WhiskersEventDetail['breadcrumbs'][number]
export type WhiskersEventRequest = NonNullable<WhiskersEventDetail['request']>
