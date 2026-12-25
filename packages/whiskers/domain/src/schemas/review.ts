import { z } from 'zod'

const SEVERITIES = ['low', 'medium', 'high', 'critical'] as const
const CATEGORIES = [
  'bug',
  'security',
  'performance',
  'style',
  'maintainability',
  'convention',
] as const
const VERDICTS = ['approve', 'request_changes', 'comment'] as const

/**
 * Severity drives the blocking verdict, so an unrecognized label must never
 * silently soften one — models reach for these synonyms constantly.
 */
const SEVERITY_ALIASES: Record<string, (typeof SEVERITIES)[number]> = {
  blocker: 'critical',
  fatal: 'critical',
  severe: 'high',
  major: 'high',
  important: 'high',
  moderate: 'medium',
  warning: 'medium',
  normal: 'medium',
  minor: 'low',
  nit: 'low',
  nitpick: 'low',
  trivial: 'low',
  info: 'low',
  informational: 'low',
  suggestion: 'low',
}

function normalize(value: unknown): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value
}

/**
 * Models vary on casing (`"Security"`, `"HIGH"`), so normalize before the enum —
 * otherwise the fallback would reclassify a correctly-labelled finding.
 */
function looseEnum<const T extends readonly [string, ...string[]]>(values: T, fallback: T[number]) {
  return z.preprocess(normalize, z.enum(values).catch(fallback))
}

const SeveritySchema = z.preprocess((value) => {
  const normalized = normalize(value)
  return typeof normalized === 'string' ? (SEVERITY_ALIASES[normalized] ?? normalized) : normalized
}, z.enum(SEVERITIES).catch('medium'))

/**
 * A model that copies `\u0000` out of code without escaping it answers the character itself, which
 * Postgres stores in no text. Written out it is what the code says, and the quote is found there.
 */
const LlmTextSchema = z.string().overwrite((text) => text.replaceAll('\0', '\\u0000'))

/**
 * The contract `generateObject` holds the model to. `file` and `title` are the
 * only hard requirements — cheap models routinely drop the rest or answer a line
 * 0, and a dropped body or an odd value shouldn't cost a whole review.
 */
export const LlmFindingSchema = z.object({
  file: z.string(),
  line: z.number().int().positive().nullable().catch(null).default(null),
  severity: SeveritySchema,
  category: looseEnum(CATEGORIES, 'bug'),
  title: LlmTextSchema,
  body: LlmTextSchema.catch('').default(''),
  suggestion: LlmTextSchema.nullable().catch(null).default(null),
  evidence: LlmTextSchema.catch('').default(''),
  doneWhen: LlmTextSchema.nullable().optional().catch(undefined),
})
export type LlmFinding = z.infer<typeof LlmFindingSchema>

export const LlmReviewSchema = z.object({
  findings: z.array(LlmFindingSchema).default([]),
  summary: LlmTextSchema.catch('').default(''),
  verdict: looseEnum(VERDICTS, 'comment'),
})
export type LlmReview = z.infer<typeof LlmReviewSchema>

/** The checker's ruling on each finding the reviewer raised, by position. */
export const LlmVerdictsSchema = z.object({
  verdicts: z.array(
    z.object({
      index: z.number().int().nonnegative(),
      keep: z.boolean(),
      severity: SeveritySchema,
      reason: LlmTextSchema.default(''),
    }),
  ),
})
export type LlmVerdicts = z.infer<typeof LlmVerdictsSchema>

/**
 * A second look at one disputed finding. Whatever is not a clear "withdrawn" leaves it standing;
 * `file`, `line` and `evidence` are the code that proves a withdrawal.
 */
export const LlmRulingSchema = z.object({
  ruling: looseEnum(['stands', 'withdrawn'], 'stands'),
  reason: LlmTextSchema.trim().min(1),
  file: z.string().nullable().default(null),
  line: z.number().int().positive().nullable().catch(null).default(null),
  evidence: LlmTextSchema.nullable().default(null),
})
export type LlmRuling = z.infer<typeof LlmRulingSchema>

/**
 * Whether the blockers of earlier rounds still hold; `blocker` is its number in the question. Only a
 * clear "fixed" or "withdrawn" lets go of one, on the line `file`, `line` and `evidence` name. An odd
 * value costs its own ruling, never the answer about the others.
 */
export const LlmRecheckSchema = z.object({
  rulings: z
    .array(
      z.object({
        blocker: z.coerce.number().int().catch(0),
        ruling: looseEnum(['open', 'fixed', 'withdrawn'], 'open'),
        reason: LlmTextSchema.catch('').default(''),
        file: z.string().nullable().catch(null).default(null),
        line: z.number().int().positive().nullable().catch(null).default(null),
        evidence: LlmTextSchema.nullable().catch(null).default(null),
      }),
    )
    .default([]),
})
export type LlmRecheck = z.infer<typeof LlmRecheckSchema>
