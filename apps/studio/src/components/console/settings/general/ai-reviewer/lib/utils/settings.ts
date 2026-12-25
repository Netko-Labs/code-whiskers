import {
  INHERITED_REVIEWER_SETTINGS,
  REVIEWER_PROVIDERS,
  type ReviewerSettings,
  ReviewerSettingsSchema,
  type ReviewerSettingsUpdate,
} from '@code-whiskers/studio-domain'
import type {
  InstanceReviewer,
  InstanceReviewerTest,
  ReviewerCredentialName,
  ReviewerCredentialPresence,
  ReviewerProvider,
} from '@/integrations/studio-api'
import { changesBetween } from '@/shared/changes-between'
import { formatCost } from '@/shared/format-cost'
import { numberOrNull } from '../../../../lib'
import type {
  ActiveProviders,
  CredentialSummary,
  FieldNote,
  ReviewerCheck,
  ReviewerCredentialState,
  ReviewerDraft,
  ReviewerEdits,
  ReviewerField,
  ReviewerModelSpec,
} from '../types'
import {
  CREDENTIAL_LABEL,
  CREDENTIAL_PROVIDER,
  FIELD_LABEL,
  MODEL_PROVIDER,
  TEST_ROLE_LABEL,
} from '../values'

export function draftFrom(settings: ReviewerSettings = INHERITED_REVIEWER_SETTINGS): ReviewerDraft {
  return {
    provider: settings.provider ?? '',
    model: settings.model ?? '',
    verifyModel: settings.verifyModel ?? '',
    mentionProvider: settings.mentionProvider ?? '',
    mentionModel: settings.mentionModel ?? '',
    effort: settings.effort ?? '',
    maxTurns: settings.maxTurns?.toString() ?? '',
    maxBudgetUsd: settings.maxBudgetUsd?.toString() ?? '',
  }
}

const orNull = (value: string): string | null => value.trim() || null

/** The draft as studio takes it, or the first field it would refuse. */
export function parseDraft(
  draft: ReviewerDraft,
): { settings: ReviewerSettings; error: null } | { settings: null; error: string } {
  const parsed = ReviewerSettingsSchema.safeParse({
    provider: orNull(draft.provider),
    model: orNull(draft.model),
    verifyModel: orNull(draft.verifyModel),
    mentionProvider: orNull(draft.mentionProvider),
    mentionModel: orNull(draft.mentionModel),
    effort: orNull(draft.effort),
    maxTurns: numberOrNull(draft.maxTurns),
    maxBudgetUsd: numberOrNull(draft.maxBudgetUsd),
  })
  if (parsed.success) return { settings: parsed.data, error: null }
  const issue = parsed.error.issues[0]
  const field = issue?.path[0]
  const label =
    typeof field === 'string' && field in FIELD_LABEL
      ? FIELD_LABEL[field as keyof ReviewerDraft]
      : 'Settings'
  return { settings: null, error: `${label}: ${issue?.message ?? 'invalid'}` }
}

/** Only what was edited. A model means nothing to another provider, so the two go together. */
export function updateFrom(
  settings: ReviewerSettings,
  saved: ReviewerSettings = INHERITED_REVIEWER_SETTINGS,
): ReviewerSettingsUpdate {
  const { provider, model, mentionProvider, mentionModel } = settings
  const changes = changesBetween(saved, settings)
  return {
    ...changes,
    ...(('provider' in changes || 'model' in changes) && { provider, model }),
    ...(('mentionProvider' in changes || 'mentionModel' in changes) && {
      mentionProvider,
      mentionModel,
    }),
  }
}

/**
 * One change to the draft. The worker takes a model set here over everything, so another provider
 * lets go of the model named for the last one; going back to the saved provider brings it back.
 */
export function withEdit(
  edits: ReviewerEdits,
  saved: ReviewerDraft,
  field: ReviewerField,
  value: string,
): ReviewerEdits {
  const model =
    field === MODEL_PROVIDER.model
      ? 'model'
      : field === MODEL_PROVIDER.mentionModel
        ? 'mentionModel'
        : null
  if (!model) return { ...edits, [field]: value }
  const { [field]: _provider, [model]: _model, ...others } = edits
  return value === saved[field] ? others : { ...others, [field]: value, [model]: '' }
}

export function asProvider(value: unknown): ReviewerProvider | null {
  return REVIEWER_PROVIDERS.find((provider) => provider === value) ?? null
}

/** What an empty field runs on; null while the console decides it, or the worker has not said. */
export function inheritedOf({ origin }: Pick<FieldNote, 'origin'>): string | null {
  if (!origin || origin.source === 'console' || origin.value === null) return null
  return String(origin.value)
}

/** The draft's providers; an empty field runs on whatever the worker inherits. */
export function activeProviders(
  draft: Pick<ReviewerDraft, 'provider' | 'mentionProvider'>,
  reviewer: InstanceReviewer | undefined,
): ActiveProviders {
  const { provider, mentionProvider } = reviewer?.origins ?? {}
  const inherited = {
    review: provider?.value ?? reviewer?.provider,
    mention: mentionProvider?.value ?? reviewer?.mention?.provider,
  }
  return {
    review: asProvider(draft.provider) ?? asProvider(inherited.review),
    mention: asProvider(draft.mentionProvider) ?? asProvider(inherited.mention),
  }
}

function usesOf(credential: ReviewerCredentialPresence, providers: ActiveProviders): string[] {
  const provider = CREDENTIAL_PROVIDER[credential.name]
  return [
    ...(providers.review === provider ? ['reviews'] : []),
    ...(providers.mention === provider ? ['mentions and fixes'] : []),
  ]
}

/** Which keys the chosen providers need, and whether each one is there. */
export function credentialSummaries(
  credentials: ReviewerCredentialPresence[],
  reviewer: InstanceReviewer | undefined,
  providers: ActiveProviders,
): CredentialSummary[] {
  const held = reviewer && [
    ...(reviewer.keys ?? reviewer.credentials),
    ...(reviewer.mention?.credentials ?? []),
  ]
  const stateOf = (
    credential: ReviewerCredentialPresence,
    isUsed: boolean,
  ): ReviewerCredentialState => {
    if (credential.isSet) return credential.isReadable ? 'stored' : 'unreadable'
    if (held?.some((one) => one.name === credential.name && one.isSet)) return 'env'
    return isUsed ? 'needed' : 'unset'
  }
  return credentials.map((credential) => {
    const uses = usesOf(credential, providers)
    return { credential, uses, state: stateOf(credential, uses.length > 0) }
  })
}

/** The key's own field, so whatever reports it missing can lead there. */
export const credentialFieldId = (name: ReviewerCredentialName): string => `credential-${name}`

export function credentialText({ state, uses }: CredentialSummary): string {
  if (state === 'stored') return 'Stored here, encrypted'
  if (state === 'unreadable') return 'Stored under another ENCRYPTION_KEY: paste it again'
  if (state === 'env') return 'From the worker’s env'
  return state === 'needed' ? `Missing: ${uses.join(', ')} stop` : 'Not stored here'
}

/** What a folded list of keys holds: "OpenAI stored", or that there is nothing in it. */
export function otherKeysText(summaries: CredentialSummary[]): string {
  const set = summaries.filter(({ state }) => state === 'stored' || state === 'env')
  if (set.length === 0) return 'None stored here'
  return `${set.map(({ credential }) => CREDENTIAL_LABEL[credential.name]).join(', ')} set`
}

export function catalogProviderOf(
  { catalog }: Pick<ReviewerModelSpec, 'catalog'>,
  providers: ActiveProviders,
): ReviewerProvider | null {
  return catalog === 'review' || catalog === 'mention' ? providers[catalog] : catalog
}

/** What one agent run may do, in a line: "high effort · 40 turns · no budget". */
export function agentLimitsText(
  draft: Pick<ReviewerDraft, 'effort' | 'maxTurns' | 'maxBudgetUsd'>,
  reviewer: InstanceReviewer | undefined,
): string {
  const { effort, maxTurns, maxBudgetUsd } = reviewer?.origins ?? {}
  const effortNow = draft.effort || effort?.value
  const turnsNow = draft.maxTurns || maxTurns?.value
  const budgetNow = draft.maxBudgetUsd || maxBudgetUsd?.value
  if (!effortNow && !turnsNow) return ''
  return [
    effortNow && `${effortNow} effort`,
    turnsNow && `${turnsNow} turns`,
    budgetNow ? `${formatCost(Number(budgetNow))} a review` : 'no budget',
  ]
    .filter(Boolean)
    .join(' · ')
}

/** How the chosen provider reads a diff; neutral while nobody has said which one it is. */
export function reviewerWay(provider: ReviewerProvider | null): string {
  if (provider === null) return 'Who reads the diff'
  return provider === 'claude'
    ? 'An agent that reads around in a checkout it cannot change'
    : 'One call per part of the diff'
}

/** One line per model that was asked; an older worker answers for the reviewer only. */
export function checksOf(result: InstanceReviewerTest): ReviewerCheck[] {
  const answers = result.checks ?? [{ ...result, role: 'reviewer' }]
  return answers.map(({ role, isOk, model, latencyMs, error }) => ({
    role: TEST_ROLE_LABEL[role] ?? role,
    isOk,
    text: isOk
      ? `${model} answered in ${(latencyMs / 1000).toFixed(1)} s`
      : `${model}: ${error ?? 'no answer'}`,
  }))
}

export const isDisabledModel = (value: string): boolean => value.trim().toLowerCase() === 'off'
