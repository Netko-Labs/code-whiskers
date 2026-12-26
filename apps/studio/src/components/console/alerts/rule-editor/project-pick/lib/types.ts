export type ProjectChoice = {
  id: string
  name: string
}

export type ProjectChipsProps = {
  choices: ProjectChoice[]
  chosenIds: string[]
  isInvalid: boolean
  onToggle: (projectId: string) => void
}

export type OfferRequest = {
  /** Chosen, or chosen until a moment ago: a chip never leaves from under the pointer. */
  keptIds: string[]
  words: string
}

export type OfferedProjects = {
  offered: ProjectChoice[]
  moreCount: number
}
