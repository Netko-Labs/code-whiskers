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
