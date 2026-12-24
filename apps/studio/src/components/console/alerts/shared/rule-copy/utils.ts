import type { AlertTrigger } from '@/integrations/alerts-api'
import type { RuleShape, RuleSubject, SentenceNames, SentencePart } from './types'
import {
  ISSUE_EVENT_TRIGGERS,
  NAMED_MAX,
  RATE_TRIGGERS,
  RULE_NAME_MAX,
  TRIGGER_COPY,
} from './values'

/** `5 minutes`, `1 hour`, `3 hours`. */
export function spellMinutes(minutes: number): string {
  if (minutes >= 60 && minutes % 60 === 0) {
    const hours = minutes / 60
    return `${hours} hour${hours === 1 ? '' : 's'}`
  }
  return `${minutes} minute${minutes === 1 ? '' : 's'}`
}

/** Issue events combine with each other; anything else replaces the whole selection. */
export function toggleTrigger(current: AlertTrigger[], trigger: AlertTrigger): AlertTrigger[] {
  if (!ISSUE_EVENT_TRIGGERS.includes(trigger)) return [trigger]
  const events = current.filter((candidate) => ISSUE_EVENT_TRIGGERS.includes(candidate))
  if (!events.includes(trigger)) return [...events, trigger]
  const rest = events.filter((candidate) => candidate !== trigger)
  return rest.length > 0 ? rest : events
}

export function isRateRule(triggers: AlertTrigger[]): boolean {
  return triggers.some((trigger) => RATE_TRIGGERS.includes(trigger))
}

export function subjectOf(triggers: AlertTrigger[]): RuleSubject {
  const first = triggers[0]
  return first ? TRIGGER_COPY[first].subject : 'issue'
}

const word = (text: string): SentencePart => ({ text })
const value = (text: string): SentencePart => ({ text, isValue: true })

/** Every name is a part of its own, so a line breaks between two of them and never inside one. */
function nameParts(names: string[], conjunction: 'and' | 'or'): SentencePart[] {
  const rest = names.length - NAMED_MAX
  const shown = rest > 1 ? [...names.slice(0, NAMED_MAX), `${rest} others`] : names
  return shown.flatMap((name, index) => {
    if (index === 0) return [value(name)]
    return [word(index === shown.length - 1 ? ` ${conjunction} ` : ', '), value(name)]
  })
}

/** `a`, `a or b`, `a, b or 3 others`. */
export function listed(names: string[], conjunction: 'and' | 'or'): string {
  return sentenceText(nameParts(names, conjunction))
}

const count = (total: number, noun: string) =>
  `${total.toLocaleString('en-US')} ${noun}${total === 1 ? '' : 's'}`

/** "50 errors"; "? errors" while nobody has said how many. */
function barText({ triggers, threshold }: RuleShape): string {
  const noun = triggers.includes('error_rate') ? 'error' : 'event'
  return threshold > 0 ? count(threshold, noun) : `? ${noun}s`
}

function eventParts(triggers: AlertTrigger[]): SentencePart[] {
  const isNew = triggers.includes('new_issue')
  if (!triggers.includes('issue_regressed')) return [value('a new issue'), word(' appears')]
  const back = [value(isNew ? 'a resolved one' : 'a resolved issue'), word(' comes back')]
  return isNew ? [value('a new issue'), word(' appears or '), ...back] : back
}

const NO_PROJECT: SentencePart = { text: 'no project yet', isMissing: true }

function whoseParts(projects: string[] | null): SentencePart[] {
  if (!projects) return [NO_PROJECT]
  return projects.length > 0 ? nameParts(projects, 'or') : [value('a project')]
}

/** What has to happen; a noisy project is its own subject, so it is named here. */
function whenParts(rule: RuleShape, projects: string[] | null): SentencePart[] {
  const [trigger] = rule.triggers
  if (!trigger) return [value('something this page does not know yet'), word(' happens')]
  if (ISSUE_EVENT_TRIGGERS.includes(trigger)) return eventParts(rule.triggers)
  if (!RATE_TRIGGERS.includes(trigger)) {
    const { label } = TRIGGER_COPY[trigger]
    return [value(label.charAt(0).toLowerCase() + label.slice(1))]
  }
  return [
    ...(trigger === 'error_rate' ? whoseParts(projects) : [value('an issue')]),
    word(' gets '),
    { text: barText(rule), isValue: rule.threshold > 0, isMissing: rule.threshold <= 0 },
    word(' in '),
    value(spellMinutes(rule.windowMinutes)),
  ]
}

/** Only the filters that are set: a rule without one looks everywhere and needs no words for it. */
function scopeParts(rule: RuleShape, projects: string[] | null): SentencePart[] {
  const isNamedAlready = rule.triggers.includes('error_rate')
  const isEverywhere = projects?.length === 0
  const parts = isNamedAlready || isEverywhere ? [] : [word(' in '), ...whoseParts(projects)]
  if (subjectOf(rule.triggers) === 'review') return parts
  const isPlace = parts.length === 0 && !isRateRule(rule.triggers)
  if (rule.environment) parts.push(word(isPlace ? ' in ' : ' on '), value(rule.environment))
  if (rule.release) parts.push(word(' in release '), value(rule.release))
  if (rule.minLevel && rule.minLevel !== 'debug') {
    parts.push(
      word(' at '),
      value(rule.minLevel === 'fatal' ? 'fatal' : `${rule.minLevel} or above`),
    )
  }
  return parts
}

function whoParts(destinations: string[] | number, isEveryone: boolean): SentencePart[] {
  const total = typeof destinations === 'number' ? destinations : destinations.length
  if (total === 0) return [{ text: 'nobody yet', isMissing: true }]
  if (typeof destinations === 'number') return [value(count(total, 'destination'))]
  if (isEveryone && total > NAMED_MAX) return [value(`all ${total} destinations`)]
  return nameParts(destinations, 'and')
}

/** The rule read out loud: "When a new issue appears in production, tell #ops". */
export function ruleSentence(rule: RuleShape, names: SentenceNames): SentencePart[] {
  return [
    word('When '),
    ...whenParts(rule, names.projects),
    ...scopeParts(rule, names.projects),
    word(', tell '),
    ...whoParts(names.destinations, rule.notifyAll ?? false),
  ]
}

export function sentenceText(parts: SentencePart[]): string {
  return parts.map((part) => part.text).join('')
}

/** Just the condition, for places that show a rule beside other things. */
export function conditionText(rule: RuleShape, projects: string[] | null = []): string {
  return sentenceText([...whenParts(rule, projects), ...scopeParts(rule, projects)])
}

/** A new issue and a review are news once; anything that can hold on is throttled. */
export function isThrottled(triggers: AlertTrigger[]): boolean {
  return subjectOf(triggers) !== 'review' && !triggers.every((trigger) => trigger === 'new_issue')
}

export function rhythmText(rule: Pick<RuleShape, 'triggers' | 'actionIntervalMinutes'>): string {
  const [trigger] = rule.triggers
  const unit = trigger ? TRIGGER_COPY[trigger].unit : 'issue'
  if (!isThrottled(rule.triggers)) return `Once per ${unit}`
  return `At most once per ${unit} every ${spellMinutes(rule.actionIntervalMinutes)}`
}

function plainName(rule: RuleShape, trigger: AlertTrigger): string {
  if (rule.triggers.length > 1) return 'New and returning issues'
  if (!RATE_TRIGGERS.includes(trigger)) return TRIGGER_COPY[trigger].name
  const bar = `${barText(rule)} in ${spellMinutes(rule.windowMinutes)}`
  return trigger === 'error_rate' ? `Over ${bar}` : `An issue over ${bar}`
}

/** What a rule is called until someone names it: "New issues in checkout-api, production". */
export function suggestedName(rule: RuleShape, projects: string[] | null): string {
  const [trigger] = rule.triggers
  if (!trigger) return 'Alert rule'
  const where = [
    projects && projects.length > 0 && listed(projects, 'and'),
    subjectOf(rule.triggers) !== 'review' && rule.environment,
  ].filter(Boolean)
  const joiner = RATE_TRIGGERS.includes(trigger) ? ', ' : ' in '
  const name = plainName(rule, trigger) + (where.length > 0 ? joiner + where.join(', ') : '')
  return name.length > RULE_NAME_MAX ? `${name.slice(0, RULE_NAME_MAX - 1).trimEnd()}…` : name
}
