import type { RuleDraft } from './types'

export const RULE_FORM_ID = 'rule-editor'

/** The clauses, and beside them the week they are tried on. */
export const EDITOR_GRID =
  'grid w-full max-w-[1200px] items-start gap-x-12 px-gutter pt-4 pb-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr]'

export const EMPTY_DRAFT: RuleDraft = {
  installationId: null,
  name: '',
  triggers: ['new_issue'],
  isAnyProject: true,
  projectIds: [],
  environment: '',
  minLevel: null,
  release: '',
  threshold: '100',
  windowMinutes: 60,
  notifyAll: true,
  destinationIds: [],
  actionIntervalMinutes: 30,
}

export const PREVIEW_DEBOUNCE_MS = 400
export const HISTORY_SHOWN = 5
export const SUGGESTED_RELEASES = 20

export const MAX_THRESHOLD = 1_000_000
export const MAX_ENVIRONMENT = 64
export const MAX_RELEASE = 200
/** Minutes. A rule made elsewhere with another window keeps it, as one more option. */
export const WINDOW_OPTIONS = [5, 10, 15, 30, 60, 180, 360, 720, 1440]
