import type { AlertLevel, AlertTrigger } from '@/integrations/alerts-api'
import type { RuleTemplate, TriggerCopy, TriggerGroup } from './types'

export const TRIGGER_COPY: Record<AlertTrigger, TriggerCopy> = {
  new_issue: {
    label: 'A new issue appears',
    description: 'The first time an error shows up where this rule looks',
    name: 'New issues',
    subject: 'issue',
    unit: 'issue',
  },
  issue_regressed: {
    label: 'A resolved issue comes back',
    description: 'Sent the moment its next event arrives',
    name: 'Regressions',
    subject: 'issue',
    unit: 'issue',
  },
  issue_frequency: {
    label: 'An issue spikes',
    description: 'One issue gets many events in a short time',
    name: 'Issue spikes',
    subject: 'issue',
    unit: 'issue',
  },
  error_rate: {
    label: 'A project gets noisy',
    description: 'All its errors together pass a number',
    name: 'Noisy projects',
    subject: 'project',
    unit: 'project',
  },
  needs_human: {
    label: 'A pull request needs a person',
    description:
      'The rounds ran out, two pushes left the same findings open, or a file is too long to read',
    name: 'Pull requests that need a person',
    subject: 'review',
    unit: 'pull request',
  },
  mergeable: {
    label: 'A pull request is ready to merge',
    description: 'Everything was read and nothing blocks the merge',
    name: 'Pull requests ready to merge',
    subject: 'review',
    unit: 'pull request',
  },
  blocking_review: {
    label: 'A pull request needs changes',
    description: 'A round ends with something that must be fixed',
    name: 'Pull requests that need changes',
    subject: 'review',
    unit: 'round, again for a new blocker',
  },
  review_failed: {
    label: 'A review fails',
    description: 'The reviewer could not finish reading a push',
    name: 'Failed reviews',
    subject: 'review',
    unit: 'push',
  },
}

export const TRIGGER_GROUPS: TriggerGroup[] = [
  { label: 'Issues', isCombinable: true, triggers: ['new_issue', 'issue_regressed'] },
  { label: 'Volume', isCombinable: false, triggers: ['issue_frequency', 'error_rate'] },
  {
    label: 'Code review',
    isCombinable: false,
    triggers: ['needs_human', 'mergeable', 'blocking_review', 'review_failed'],
  },
]

export const RATE_TRIGGERS: AlertTrigger[] = ['issue_frequency', 'error_rate']
export const ISSUE_EVENT_TRIGGERS: AlertTrigger[] = ['new_issue', 'issue_regressed']

export const LEVEL_OPTIONS: { value: AlertLevel | ''; label: string }[] = [
  { value: '', label: 'Any level' },
  { value: 'info', label: 'Info or above' },
  { value: 'warning', label: 'Warning or above' },
  { value: 'error', label: 'Error or above' },
  { value: 'fatal', label: 'Fatal only' },
]

export const INTERVAL_OPTIONS: { value: number; label: string }[] = [
  { value: 5, label: '5m' },
  { value: 30, label: '30m' },
  { value: 60, label: '1h' },
  { value: 180, label: '3h' },
  { value: 1440, label: '24h' },
]

export const ENVIRONMENT_SUGGESTIONS = ['production', 'staging', 'development']

export const RULE_NAME_MAX = 80
/** Longer lists of names are counted, so a sentence stays one. */
export const NAMED_MAX = 2

export const RULE_TEMPLATES: RuleTemplate[] = [
  {
    key: 'new-issues',
    triggers: ['new_issue', 'issue_regressed'],
    threshold: 1,
    windowMinutes: 5,
    actionIntervalMinutes: 30,
    environment: 'production',
  },
  {
    key: 'spike',
    triggers: ['issue_frequency'],
    threshold: 100,
    windowMinutes: 60,
    actionIntervalMinutes: 60,
    environment: null,
  },
  {
    key: 'regressions',
    triggers: ['issue_regressed'],
    threshold: 1,
    windowMinutes: 5,
    actionIntervalMinutes: 30,
    environment: null,
  },
  {
    key: 'needs-human',
    triggers: ['needs_human'],
    threshold: 1,
    windowMinutes: 5,
    actionIntervalMinutes: 30,
    environment: null,
  },
]
