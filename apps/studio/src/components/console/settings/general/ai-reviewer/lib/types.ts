import type { RingState, Tone } from '@/components/shared/status'
import type {
  InstanceReviewer,
  InstanceReviewerTest,
  ReviewerCredentialName,
  ReviewerCredentialPresence,
  ReviewerOrigins,
  ReviewerProvider,
  ReviewerSettings,
  ReviewerSettingsRecord,
} from '@/integrations/studio-api'

export type ReviewerField = keyof ReviewerSettings

/** Every field as the input holds it; empty means inherit. */
export type ReviewerDraft = Record<ReviewerField, string>

/** Only what was changed since the last save. */
export type ReviewerEdits = Partial<ReviewerDraft>

type ModelFieldName = 'model' | 'verifyModel' | 'mentionModel'

export type ReviewerModelSpec = {
  field: ModelFieldName
  label: string
  description: string
  /** Whose models.dev list to search: the review or mention provider's, or a fixed one. */
  catalog: 'review' | 'mention' | ReviewerProvider
  /** Set, a switch beside the input saves the `'off'` sentinel and shows this instead. */
  offLabel?: string
}

export type ReviewerNumberSpec = {
  field: 'maxTurns' | 'maxBudgetUsd'
  label: string
  description: string
  inputMode: 'numeric' | 'decimal'
}

/** Who answers once the draft is saved; null while the worker has not said what it inherits. */
export type ActiveProviders = Record<'review' | 'mention', ReviewerProvider | null>

export type ReviewerSettingsForm = {
  record: ReviewerSettingsRecord | undefined
  reviewer: InstanceReviewer | undefined
  /** The worker was asked and did not say what it runs. */
  isWorkerSilent: boolean
  draft: ReviewerDraft
  error: string | null
  isDirty: boolean
  isPending: boolean
  isLoading: boolean
  isError: boolean
  retry: () => void
  providers: ActiveProviders
  setField: (field: ReviewerField, value: string) => void
  resetField: (field: ReviewerField) => void
  /** Where the value in force comes from, or that the edit is not saved. */
  noteOf: (field: ReviewerField) => FieldNote
  reset: () => void
  save: () => void
}

export type FieldNote = {
  isEdited: boolean
  origin: ReviewerOrigins[ReviewerField] | undefined
}

export type ReviewerFormProps = {
  form: ReviewerSettingsForm
}

export type ReviewerModelFieldProps = ReviewerFormProps & {
  spec: ReviewerModelSpec
}

export type ReviewerProviderFieldProps = ReviewerFormProps & {
  field: 'provider' | 'mentionProvider'
  label: string
  description: string
}

export type ReviewerNumberFieldProps = ReviewerFormProps & {
  spec: ReviewerNumberSpec
}

export type SelectOption = {
  value: string
  label: string
}

export type InheritSelectProps = {
  id: string
  /** Empty inherits. */
  value: string
  /** What applies then, when the worker has said so. */
  inherited: string | null
  options: SelectOption[]
  onValueChange: (value: string) => void
}

export type FieldCaptionProps = {
  note: FieldNote
}

export type ReviewerTest = {
  result: InstanceReviewerTest | null
  isRunning: boolean
  run: () => void
}

export type ReviewerTestResultProps = {
  result: InstanceReviewerTest
}

export type ReviewerCheck = {
  role: string
  isOk: boolean
  text: string
}

export type ReviewerCredentialForm = {
  value: string
  isPending: boolean
  setValue: (value: string) => void
  save: () => void
  remove: () => void
}

/**
 * Stored in studio, stored but no longer readable, held by the worker's env only, missing for an
 * active provider, or unused.
 */
export type ReviewerCredentialState = 'stored' | 'unreadable' | 'env' | 'needed' | 'unset'

export type CredentialSummary = {
  credential: ReviewerCredentialPresence
  state: ReviewerCredentialState
  /** What stops without it: "reviews", "mentions and fixes". */
  uses: string[]
}

export type ProviderKeyRowProps = {
  summary: CredentialSummary
}

export type CredentialMark = {
  state: RingState
  tone: Tone
}

export type CredentialNames = Record<ReviewerCredentialName, string>
