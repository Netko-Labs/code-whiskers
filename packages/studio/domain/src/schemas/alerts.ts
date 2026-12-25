import { z } from 'zod'
import { clip } from '../shared'
import {
  ALERT_ACTION_INTERVALS,
  ALERT_ISSUE_EVENT_TRIGGERS,
  ALERT_LEVELS,
  ALERT_SUBJECT_KINDS,
  ALERT_TEXT_MAX,
  ALERT_TITLE_MAX,
  ALERT_TRIGGERS,
  DEFAULT_ACTION_INTERVAL,
  MAX_RULE_DESTINATIONS,
  MAX_RULE_PROJECTS,
  PROJECT_IDS_MAX,
} from '../values'

export type AlertTrigger = (typeof ALERT_TRIGGERS)[number]
export type AlertLevel = (typeof ALERT_LEVELS)[number]
export type AlertSubjectKind = (typeof ALERT_SUBJECT_KINDS)[number]

const ISSUE_EVENTS: readonly string[] = ALERT_ISSUE_EVENT_TRIGGERS

/** New and regressed may share a rule; a rate or review trigger stands alone. */
export function isValidTriggerSet(triggers: readonly string[]): boolean {
  if (triggers.length === 0 || new Set(triggers).size !== triggers.length) return false
  return triggers.length === 1 || triggers.every((trigger) => ISSUE_EVENTS.includes(trigger))
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null)

const TriggersSchema = z
  .array(z.enum(ALERT_TRIGGERS))
  .min(1)
  .max(ALERT_ISSUE_EVENT_TRIGGERS.length)
  .refine(isValidTriggerSet, 'Only "new issue" and "regressed" can share a rule')

const ActionIntervalSchema = z.coerce
  .number()
  .int()
  .refine((value) => (ALERT_ACTION_INTERVALS as readonly number[]).includes(value), {
    message: `One of ${ALERT_ACTION_INTERVALS.join(', ')} minutes`,
  })

const RuleFields = {
  name: z.string().trim().min(1).max(80),
  triggers: TriggersSchema,
  projectIds: z.array(z.string().trim().min(1).max(40)).max(MAX_RULE_PROJECTS),
  environment: optionalText(64),
  minLevel: z
    .enum(ALERT_LEVELS)
    .nullish()
    .transform((value) => value ?? null),
  release: optionalText(200),
  threshold: z.coerce.number().int().min(1).max(1_000_000),
  windowMinutes: z.coerce.number().int().min(1).max(1_440),
  notifyAll: z.boolean(),
  destinationIds: z.array(z.guid()).max(MAX_RULE_DESTINATIONS),
  actionIntervalMinutes: ActionIntervalSchema,
}

export const AlertRuleCreateSchema = z.object({
  ...RuleFields,
  installationId: z.coerce.number().int().positive(),
  projectIds: RuleFields.projectIds.default([]),
  threshold: RuleFields.threshold.default(1),
  windowMinutes: RuleFields.windowMinutes.default(5),
  notifyAll: RuleFields.notifyAll.default(true),
  destinationIds: RuleFields.destinationIds.default([]),
  actionIntervalMinutes: ActionIntervalSchema.default(DEFAULT_ACTION_INTERVAL),
})
export type AlertRuleCreate = z.infer<typeof AlertRuleCreateSchema>

/** Any subset of the rule, or just `isMuted` for the list toggle. */
export const AlertRuleUpdateSchema = z
  .object(RuleFields)
  .partial()
  .extend({ isMuted: z.boolean().optional() })
export type AlertRuleUpdate = z.infer<typeof AlertRuleUpdateSchema>

export const AlertPreviewSchema = AlertRuleCreateSchema.extend({
  name: z.string().trim().max(80).default(''),
})
export type AlertPreview = z.infer<typeof AlertPreviewSchema>

const CountSchema = z.number().int().min(0)

/** Everything after `isCapped` is missing from an older worker's answer. */
export const AlertPreviewResultSchema = z.object({
  count: CountSchema,
  days: z.array(CountSchema),
  isCapped: z.boolean(),
  history: z
    .object({
      unit: z.enum(['events', 'reviews']),
      stepMs: z.number().int().positive(),
      buckets: z.array(z.object({ at: z.string(), volume: CountSchema, firings: CountSchema })),
    })
    .optional(),
  peak: CountSchema.nullish(),
  recent: z
    .array(
      z.object({
        at: z.string(),
        kind: z.enum(ALERT_SUBJECT_KINDS),
        ref: z.string(),
        title: z.string(),
        isReturn: z.boolean().optional(),
      }),
    )
    .optional(),
})
export type AlertPreviewResult = z.infer<typeof AlertPreviewResultSchema>

const AlertSubjectSchema = z.object({
  kind: z.enum(ALERT_SUBJECT_KINDS),
  ref: z.string().min(1).max(200),
})

/**
 * Whiskers → studio: a condition held. Older workers send only title, text and url. The words are
 * an error's own, so they are cut to fit, never refused: a refusal loses the alert.
 */
export const AlertFireSchema = z.object({
  title: z.string().transform((title) => clip(title, ALERT_TITLE_MAX) || 'Alert'),
  text: z.string().transform((text) => clip(text, ALERT_TEXT_MAX)),
  url: z.string().url().optional(),
  trigger: z.enum(ALERT_TRIGGERS).optional(),
  subject: AlertSubjectSchema.optional(),
  projectId: z.string().max(200).nullish(),
})
export type AlertFire = z.infer<typeof AlertFireSchema>

export const AlertsEvaluatedSchema = z.object({
  ids: z.array(z.guid()).max(1_000),
  at: z.coerce.date(),
})
export type AlertsEvaluated = z.infer<typeof AlertsEvaluatedSchema>

const IdListSchema = z
  .string()
  .max(PROJECT_IDS_MAX)
  .transform((ids) => ids.split(',').filter(Boolean))

/**
 * All of them, one rule's, or one place's: what the rules of an `organization` sent, or what was
 * about a `repository` or one of these projects.
 */
export const AlertFiringsQuerySchema = z.object({
  ruleId: z.guid().optional(),
  organization: z.string().trim().min(1).max(100).optional(),
  repository: z.string().trim().min(1).max(200).optional(),
  projectIds: IdListSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
})
export type AlertFiringsQuery = z.infer<typeof AlertFiringsQuerySchema>

/**
 * Whiskers → studio: a project was created, or its repository link changed. Only a change carries
 * `previousRepository`, null when it had none.
 */
export const ProjectCreatedBodySchema = z.object({
  projectId: z.string().min(1).max(200),
  name: z.string().min(1).max(200),
  repository: z.string().max(200).nullish(),
  previousRepository: z.string().max(200).nullish(),
})
export type ProjectCreatedBody = z.infer<typeof ProjectCreatedBodySchema>

/**
 * Whiskers' answer to "which projects are there, and whose are they?". `linkedAt` is null for a
 * repository the project was created with; older workers give no dates.
 */
export const RuleProjectListSchema = z.array(
  ProjectCreatedBodySchema.omit({ previousRepository: true }).extend({
    createdAt: z.coerce.date().optional(),
    linkedAt: z.coerce.date().nullish(),
  }),
)
export type RuleProject = z.infer<typeof RuleProjectListSchema>[number]

/** Studio → whiskers: the condition of a draft rule, scoped to the installation's login. */
export type WhiskersAlertPreviewBody = Pick<
  AlertPreview,
  | 'triggers'
  | 'projectIds'
  | 'environment'
  | 'minLevel'
  | 'release'
  | 'threshold'
  | 'windowMinutes'
  | 'actionIntervalMinutes'
> & { owner: string }

export type AlertDeliveryRecord = {
  integrationId: string
  name: string
  kind: string
  isDelivered: boolean
  /** The last answer that was not a yes; kept while the next attempt waits. */
  error: string | null
  attempts?: number
  /** ISO time; set while attempts are still being made. */
  pendingSince?: string | null
}
