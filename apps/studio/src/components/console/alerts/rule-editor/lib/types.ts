import type { SearchSchemaInput } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type {
  AlertLevel,
  AlertPreview,
  AlertRule,
  AlertRuleInput,
  AlertTrigger,
} from '@/integrations/alerts-api'
import type { Integration, Organization } from '@/integrations/studio-api'
import type { WhiskersProject } from '@/integrations/whiskers'
import type { ConsoleScope } from '../../../shared/console-scope'
import type { RuleTemplateKey, SentencePart } from '../../shared/rule-copy'

/** Text fields stay strings while typed; `inputFromDraft` turns them into the API shape. */
export type RuleDraft = {
  installationId: number | null
  name: string
  triggers: AlertTrigger[]
  /** Kept apart from the list: a list someone emptied is a mistake, never "every project". */
  isAnyProject: boolean
  projectIds: string[]
  environment: string
  minLevel: AlertLevel | null
  release: string
  threshold: string
  windowMinutes: number
  notifyAll: boolean
  destinationIds: string[]
  actionIntervalMinutes: number
}

export type RuleEditing = {
  draft: RuleDraft
  /** What the draft was last in step with; an edit is where the two differ. */
  base: RuleDraft
  /** The rule as last read, to notice that it moved. */
  stored: RuleDraft
}

export type DraftAction =
  | { kind: 'set'; patch: Partial<RuleDraft> }
  | { kind: 'toggle-trigger'; trigger: AlertTrigger }
  | { kind: 'toggle-project'; projectId: string }
  | { kind: 'toggle-destination'; destinationId: string }
  | { kind: 'move-to'; installationId: number }

/** One entry per field that stops a save, worded for the place it is shown in. */
export type DraftProblems = {
  triggers?: string
  threshold?: string
  projects?: string
  destinations?: string
}

export type RuleEditorPageProps = {
  ruleId?: string
  start?: RuleEditorSearch
}

/** A rule that exists also says its state under its sentence. */
export type RuleEditorSkeletonProps = {
  isNew: boolean
}

export type RuleSource =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'unconnected' }
  | { status: 'elsewhere'; owner: string; scope: ConsoleScope }
  /** `missing`: what did not load, as a sentence begins with it. */
  | { status: 'error'; missing: string; retry: () => void }
  | { status: 'ready'; initial: RuleDraft; rule: AlertRule | null }

export type RuleEditorProps = {
  initial: RuleDraft
  rule: AlertRule | null
}

/** What the draft can point at. A list that did not load is undefined, never empty. */
export type RuleChoices = {
  isOwnerReadFailed: boolean
  canAddDestination: boolean
  installations: Organization[]
  projects: WhiskersProject[] | undefined
  destinations: Integration[] | undefined
  retry: () => void
}

export type RuleSaving = {
  input: AlertRuleInput
  onSaved: () => void
}

export type RuleSave = {
  isSaving: boolean
  save: (saving: RuleSaving) => void
}

export type RuleEditorModel = RuleChoices & {
  draft: RuleDraft
  dispatch: (action: DraftAction) => void
  /** What was wrong from the start, and once a save was tried everything that stops one. */
  problems: DraftProblems
  sentence: SentencePart[]
  /** What the rule is called while nobody names it. */
  suggestedName: string
  /** With nobody to tell it waits, or will once saved, until there is a first destination. */
  isWaiting: boolean
  isDirty: boolean
  isSaving: boolean
  submit: () => void
  discard: () => void
}

export type PreviewState =
  /** Something the count needs is still missing. */
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'unavailable'; retry: () => void }
  /** Asked again it would get the same answer: another condition is what helps. */
  | { status: 'refused'; reason: string }
  | { status: 'ready'; preview: AlertPreview; isRecounting: boolean }

export type StepProps = {
  model: RuleEditorModel
}

export type EditorStepProps = {
  label: string
  children: ReactNode
}

export type RuleHeaderProps = {
  model: RuleEditorModel
  rule: AlertRule | null
}

export type RuleMetaProps = {
  rule: AlertRule
  model: RuleEditorModel
}

export type UnsavedRuleProps = {
  model: RuleEditorModel
}

export type DeleteRuleDialogProps = {
  rule: AlertRule
}

export type TriggerOptionProps = {
  trigger: AlertTrigger
  isChosen: boolean
  isCombinable: boolean
  onToggle: () => void
  /** The numbers of a trigger that counts, shown while it is chosen. */
  children?: ReactNode
}

export type DestinationPickProps = {
  destination: Integration
  isChosen: boolean
  isTesting: boolean
  isPickable: boolean
  hasProblem: boolean
  onToggle: () => void
  onTest: () => void
}

export type FilterSuggestions = {
  environments: string[]
  releases: string[]
}

export type SuggestionsProps = {
  id: string
  values: string[]
}

export type RuleEditorSearch = {
  template?: RuleTemplateKey
  /** The project it is asked for. */
  project?: string
}

export type RuleEditorSearchInput = {
  template?: string
  project?: string
} & SearchSchemaInput
