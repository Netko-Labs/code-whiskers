import { z } from 'zod'

export const ALERT_TRIGGERS = [
  'new_issue',
  'issue_regressed',
  'issue_frequency',
  'error_rate',
  'review_failed',
  'blocking_review',
  'needs_human',
  'mergeable',
] as const
export const ALERT_LEVELS = ['debug', 'info', 'warning', 'error', 'fatal'] as const
export const ALERT_ACTION_INTERVALS = [5, 30, 60, 180, 1440] as const
export const ALERT_RULE_STATES = ['armed', 'firing', 'muted', 'waiting'] as const
export const ALERT_FIRING_STATUSES = ['delivered', 'partial', 'failed', 'undelivered'] as const
export const ALERT_SUBJECT_KINDS = ['issue', 'review', 'project'] as const

const TRIGGERS: readonly string[] = ALERT_TRIGGERS
const isTrigger = (value: string): value is (typeof ALERT_TRIGGERS)[number] =>
  TRIGGERS.includes(value)

/** An open tab outlives a deploy: a trigger it has never heard of must not blank the whole list. */
const triggerListSchema = z.array(z.string()).transform((list) => list.filter(isTrigger))

/** Studio sends a waiting rule as `muted`, which a console from before can read, and flags it. */
const stateOf = <State>(state: State, isWaiting: boolean | undefined) =>
  isWaiting ? ('waiting' as const) : state

/** Whether a rule's latest alert got through. */
export const alertLastFiringSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(ALERT_FIRING_STATUSES),
  isSending: z.boolean(),
  createdAt: z.coerce.date(),
})

export const alertRuleSchema = z
  .object({
    id: z.string(),
    installationId: z.number(),
    organization: z.string(),
    name: z.string(),
    triggers: triggerListSchema,
    projectIds: z.array(z.string()),
    environment: z.string().nullable(),
    minLevel: z.enum(ALERT_LEVELS).nullable(),
    release: z.string().nullable(),
    threshold: z.number(),
    windowMinutes: z.number(),
    notifyAll: z.boolean(),
    destinationIds: z.array(z.string()),
    actionIntervalMinutes: z.number(),
    defaultFor: z.string().nullable(),
    state: z.enum(ALERT_RULE_STATES),
    isWaiting: z.boolean().optional(),
    destinationCount: z.number().optional(),
    lastFiredAt: z.coerce.date().nullable(),
    lastFiring: alertLastFiringSchema.nullish(),
    lastEvaluatedAt: z.coerce.date().nullable(),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
  })
  .transform(({ isWaiting, ...rule }) => ({ ...rule, state: stateOf(rule.state, isWaiting) }))
export const alertRuleListSchema = z.array(alertRuleSchema)

export const alertDeliverySchema = z.object({
  integrationId: z.string(),
  name: z.string(),
  kind: z.string(),
  isDelivered: z.boolean(),
  error: z.string().nullable(),
  attempts: z.number().optional(),
  pendingSince: z.coerce.date().nullish(),
})

export const alertFiringSchema = z.object({
  id: z.string(),
  ruleId: z.string(),
  ruleName: z.string(),
  installationId: z.number(),
  trigger: z.enum(ALERT_TRIGGERS).nullable().catch(null),
  subjectKind: z.enum(ALERT_SUBJECT_KINDS).nullable(),
  subjectRef: z.string().nullable(),
  projectId: z.string().nullable(),
  title: z.string(),
  text: z.string(),
  url: z.string().nullable(),
  status: z.enum(ALERT_FIRING_STATUSES),
  isSending: z.boolean().optional(),
  deliveries: z.array(alertDeliverySchema),
  createdAt: z.coerce.date(),
})
export const alertFiringListSchema = z.array(alertFiringSchema)

export const alertPreviewSchema = z.object({
  count: z.number(),
  days: z.array(z.number()),
  isCapped: z.boolean(),
  /** What the rule watches, bucket by bucket, and where it would have fired. */
  history: z
    .object({
      unit: z.enum(['events', 'reviews']),
      stepMs: z.number(),
      buckets: z.array(z.object({ at: z.coerce.date(), volume: z.number(), firings: z.number() })),
    })
    .optional(),
  /** A rate rule's fullest window, so a threshold nothing reached can be put within reach. */
  peak: z.number().nullish(),
  recent: z
    .array(
      z.object({
        at: z.coerce.date(),
        kind: z.enum(ALERT_SUBJECT_KINDS),
        ref: z.string(),
        title: z.string(),
        isReturn: z.boolean().optional(),
      }),
    )
    .optional(),
})

export const alertCreatedSchema = z
  .object({
    id: z.string(),
    state: z.enum(ALERT_RULE_STATES).optional(),
    isWaiting: z.boolean().optional(),
  })
  .transform(({ id, state, isWaiting }) => ({ id, state: stateOf(state, isWaiting) }))
export const alertOkSchema = z.object({ ok: z.boolean() })
