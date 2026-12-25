import { MAX_RULE_PROJECTS } from '@code-whiskers/studio-domain'
import { countOf, formatInteger } from '@/components/shared/stats'
import type { AlertRule, AlertRuleInput, AlertRulePatch } from '@/integrations/alerts-api'
import type { Integration, Organization } from '@/integrations/studio-api'
import type { WhiskersProject, WhiskersRelease } from '@/integrations/whiskers'
import { searchText } from '../../../shared/console-routing'
import { type ConsoleScope, startingOrganization } from '../../../shared/console-scope'
import {
  ENVIRONMENT_SUGGESTIONS,
  isRateRule,
  RULE_TEMPLATES,
  type RuleShape,
  type RuleTemplateKey,
  type SentenceNames,
  spellMinutes,
  subjectOf,
  suggestedName,
  toggleTrigger,
} from '../../shared/rule-copy'
import { isProjectOf, namesOf } from '../../shared/rule-names'
import type {
  DraftAction,
  DraftProblems,
  FilterSuggestions,
  RuleDraft,
  RuleEditing,
  RuleEditorSearch,
  RuleEditorSearchInput,
} from './types'
import { EMPTY_DRAFT, MAX_THRESHOLD, SUGGESTED_RELEASES, WINDOW_OPTIONS } from './values'

function toggled(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
}

export function draftReducer(draft: RuleDraft, action: DraftAction): RuleDraft {
  switch (action.kind) {
    case 'set':
      return { ...draft, ...action.patch }
    case 'toggle-trigger':
      return { ...draft, triggers: toggleTrigger(draft.triggers, action.trigger) }
    case 'toggle-project':
      return { ...draft, projectIds: toggled(draft.projectIds, action.projectId) }
    case 'toggle-destination':
      return { ...draft, destinationIds: toggled(draft.destinationIds, action.destinationId) }
    case 'move-to':
      return {
        ...draft,
        installationId: action.installationId,
        isAnyProject: true,
        projectIds: [],
        notifyAll: true,
        destinationIds: [],
      }
  }
}

export function draftFromRule(rule: AlertRule): RuleDraft {
  return {
    installationId: rule.installationId,
    name: rule.name,
    triggers: rule.triggers,
    isAnyProject: rule.projectIds.length === 0,
    projectIds: rule.projectIds,
    environment: rule.environment ?? '',
    minLevel: rule.minLevel,
    release: rule.release ?? '',
    threshold: String(rule.threshold),
    windowMinutes: rule.windowMinutes,
    notifyAll: rule.notifyAll,
    destinationIds: rule.destinationIds,
    actionIntervalMinutes: rule.actionIntervalMinutes,
  }
}

/** A name nobody chose opens blank, so that it goes on saying what the rule does. */
export function draftToEdit(rule: AlertRule, projects: string[] | null): RuleDraft {
  const draft = draftFromRule(rule)
  return rule.name === suggestedName(rule, projects) ? { ...draft, name: '' } : draft
}

export function draftFromTemplate(key: RuleTemplateKey | undefined): RuleDraft {
  const template = RULE_TEMPLATES.find((candidate) => candidate.key === key)
  if (!template) return EMPTY_DRAFT
  return {
    ...EMPTY_DRAFT,
    triggers: template.triggers,
    threshold: String(template.threshold),
    windowMinutes: template.windowMinutes,
    actionIntervalMinutes: template.actionIntervalMinutes,
    environment: template.environment ?? '',
  }
}

/**
 * A new rule watches the place it is asked for: all of an organization, or the projects of one
 * repository, unless it has none or more than a rule can name. A project that is gone or that nobody
 * connected owns leaves the choice open, never on all of them.
 */
export function newRuleDraft(
  template: RuleTemplateKey | undefined,
  place: ConsoleScope,
  projects: WhiskersProject[],
  orgs: Organization[],
): RuleDraft | null {
  const owner = startingOrganization(place, orgs)
  if (!owner) return null
  const draft = { ...draftFromTemplate(template), installationId: owner.installationId }
  const asked = place.organization ? [] : (place.projectIds ?? [])
  if (asked.length === 0 || asked.length > MAX_RULE_PROJECTS) return draft
  const watched = projects.filter(
    (project) => asked.includes(project.id) && isProjectOf(owner.login, project),
  )
  return { ...draft, isAnyProject: false, projectIds: watched.map(({ id }) => id) }
}

/** NaN for anything but a whole number the API takes. */
function thresholdOf(text: string): number {
  const amount = /^\d+$/.test(text.trim()) ? Number(text) : Number.NaN
  return amount >= 1 && amount <= MAX_THRESHOLD ? amount : Number.NaN
}

/**
 * Why a count can never be reached. It stops no save, because the limit can be raised later. What a
 * project may send starts with a whole minute's worth, so a window holds one more than its minutes.
 */
export function unreachableReason(draft: RuleDraft, perMinute: number | undefined): string | null {
  if (!perMinute) return null
  const most = perMinute * (draft.windowMinutes + 1)
  return thresholdOf(draft.threshold) > most
    ? `At most ${countOf(most, 'error')} from one project get through in ${spellMinutes(draft.windowMinutes)}, so this will never fire.`
    : null
}

function conditionProblems(draft: RuleDraft): DraftProblems {
  const isCountMissing = isRateRule(draft.triggers) && Number.isNaN(thresholdOf(draft.threshold))
  return {
    ...(draft.triggers.length === 0 && { triggers: 'Choose what this rule watches for.' }),
    ...(isCountMissing && {
      threshold: draft.threshold.trim()
        ? `Use a whole number from 1 to ${formatInteger(MAX_THRESHOLD)}.`
        : 'Say how many it takes.',
    }),
    ...(!draft.isAnyProject &&
      draft.projectIds.length === 0 && {
        projects: 'Choose at least one project, or watch any of them.',
      }),
  }
}

/** Everything stopping a save. Nobody can be asked to choose from an empty or unread list. */
export function problemsOf(
  draft: RuleDraft,
  destinations: Integration[] | undefined,
): DraftProblems {
  const isNobody =
    !draft.notifyAll && draft.destinationIds.length === 0 && Boolean(destinations?.length)
  return {
    ...conditionProblems(draft),
    ...(isNobody && { destinations: 'Choose at least one destination, or tell every one.' }),
  }
}

/** Before a first try to save, only what was already wrong when the rule was opened is said. */
export function standingProblems(now: DraftProblems, atOpening: DraftProblems): DraftProblems {
  return Object.fromEntries(Object.entries(now).filter(([field]) => field in atOpening))
}

/** The API shape, or null while the condition is incomplete. */
export function inputFromDraft(draft: RuleDraft, name: string): AlertRuleInput | null {
  if (draft.installationId === null || Object.keys(conditionProblems(draft)).length > 0) return null
  const isReview = subjectOf(draft.triggers) === 'review'
  return {
    installationId: draft.installationId,
    name: draft.name.trim() || name,
    triggers: draft.triggers,
    projectIds: draft.isAnyProject ? [] : draft.projectIds,
    environment: (!isReview && draft.environment.trim()) || null,
    minLevel: isReview ? null : draft.minLevel,
    release: (!isReview && draft.release.trim()) || null,
    threshold: isRateRule(draft.triggers) ? thresholdOf(draft.threshold) : 1,
    windowMinutes: draft.windowMinutes,
    notifyAll: draft.notifyAll,
    destinationIds: draft.notifyAll ? [] : draft.destinationIds,
    actionIntervalMinutes: draft.actionIntervalMinutes,
  }
}

/** Only the condition decides the preview: renaming or re-routing a rule does not recount. */
export function previewInputOf(draft: RuleDraft): AlertRuleInput | null {
  const input = inputFromDraft({ ...draft, name: '' }, '')
  return input && { ...input, notifyAll: true, destinationIds: [] }
}

export function isSameDraft(a: RuleDraft, b: RuleDraft): boolean {
  const settled = (draft: RuleDraft) =>
    JSON.stringify({
      ...draft,
      triggers: [...draft.triggers].sort(),
      projectIds: draft.isAnyProject ? [] : [...draft.projectIds].sort(),
      destinationIds: draft.notifyAll ? [] : [...draft.destinationIds].sort(),
    })
  return settled(a) === settled(b)
}

const settled = (value: unknown) => JSON.stringify(Array.isArray(value) ? [...value].sort() : value)

/** The fields of `after` that are not as they were; the order of a list says nothing. */
function changesBetween<Fields extends object>(
  before: Partial<Fields>,
  after: Fields,
): Partial<Fields> {
  const changes: Partial<Fields> = {}
  for (const key in after) {
    if (settled(before[key]) !== settled(after[key])) changes[key] = after[key]
  }
  return changes
}

/** The stored rule moved, by a save here or by someone else: edits stay, the rest goes along. */
export function followed(editing: RuleEditing, stored: RuleDraft): RuleEditing {
  if (isSameDraft(stored, editing.stored)) return editing
  const edits = changesBetween(editing.base, editing.draft)
  return { draft: { ...stored, ...edits }, base: stored, stored }
}

/** Only what was changed here: the rest may be someone else's by now, and would undo theirs. */
export function patchOf(rule: AlertRule, input: AlertRuleInput): AlertRulePatch {
  return changesBetween(inputFromDraft(draftFromRule(rule), '') ?? {}, input)
}

/** What the copy reads: blank text filters mean "any", a blank count reads as none. */
export function shapeOfDraft(draft: RuleDraft): RuleShape {
  return {
    ...draft,
    projectIds: draft.isAnyProject ? [] : draft.projectIds,
    environment: draft.environment.trim() || null,
    release: draft.release.trim() || null,
    threshold: thresholdOf(draft.threshold) || 0,
  }
}

export function namesOfDraft(
  draft: RuleDraft,
  projects: WhiskersProject[] | undefined,
  destinations: Integration[] | undefined,
): SentenceNames {
  if (draft.installationId === null) return { projects: [], destinations: 0 }
  const names = namesOf(
    {
      installationId: draft.installationId,
      projectIds: draft.isAnyProject ? [] : draft.projectIds,
      notifyAll: draft.notifyAll,
      destinationIds: draft.destinationIds,
    },
    projects,
    destinations,
  )
  return {
    projects: draft.isAnyProject || draft.projectIds.length > 0 ? names.projects : null,
    destinations:
      destinations || !draft.notifyAll ? names.destinations : ['every destination it has'],
  }
}

export function windowOptions(current: number): number[] {
  return [...new Set([...WINDOW_OPTIONS, current])].sort((a, b) => a - b)
}

/**
 * Names the watched projects have really reported, before the usual ones. `reported` comes from
 * events; a release also names where it was deployed, which may have sent nothing yet.
 */
export function suggestionsOf(
  releases: WhiskersRelease[],
  reported: string[],
  { isAnyProject, projectIds }: Pick<RuleDraft, 'isAnyProject' | 'projectIds'>,
): FilterSuggestions {
  const watched = releases.filter(
    (release) => isAnyProject || projectIds.includes(release.projectId),
  )
  const deployed = watched.flatMap((release) => release.environments.map(({ name }) => name))
  return {
    environments: [...new Set([...reported, ...deployed, ...ENVIRONMENT_SUGGESTIONS])],
    releases: [...new Set(watched.map((release) => release.release))].slice(0, SUGGESTED_RELEASES),
  }
}

/** Always names its key: the router lays this over the address, and would hand on what was typed. */
export function parseRuleEditorSearch(search: RuleEditorSearchInput): RuleEditorSearch {
  return {
    template: RULE_TEMPLATES.find(({ key }) => key === search.template)?.key,
    project: searchText(search.project),
  }
}
