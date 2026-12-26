import { subjectOf } from '../../../shared/rule-copy'
import { isProjectOf } from '../../../shared/rule-names'
import type { RuleEditorModel } from '../../lib'
import type { OfferedProjects, OfferRequest, ProjectChoice } from './types'
import { PROJECTS_OFFERED } from './values'

/** By name. Of many projects the first few and those of the rule, or what the words are part of. */
export function offeredProjects(
  choices: ProjectChoice[],
  { keptIds, words }: OfferRequest,
): OfferedProjects {
  const needle = words.trim().toLowerCase()
  const found = choices
    .filter(({ name }) => name.toLowerCase().includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
  const isKept = ({ id }: ProjectChoice) => !needle && keptIds.includes(id)
  const others = new Set(found.filter((choice) => !isKept(choice)).slice(0, PROJECTS_OFFERED))
  const offered = found.filter((choice) => isKept(choice) || others.has(choice))
  return { offered, moreCount: found.length - offered.length }
}

/** Errors go by the project, reviews by the organization: a rule about those loses what moved. */
export function lostReviews({
  draft,
  projects,
  installations,
}: Pick<RuleEditorModel, 'draft' | 'projects' | 'installations'>): string | null {
  const owner = installations.find((org) => org.installationId === draft.installationId)
  if (!owner || draft.isAnyProject || subjectOf(draft.triggers) !== 'review') return null
  const moved = projects?.find(
    (project) => draft.projectIds.includes(project.id) && !isProjectOf(owner.login, project),
  )
  if (!moved?.repository) return null
  const [now] = moved.repository.split('/')
  return `${moved.name} is linked to ${moved.repository} now, so a rule of ${now} hears of its reviews, not this one.`
}
