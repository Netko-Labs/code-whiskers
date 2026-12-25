import { createLogger } from '@code-whiskers/logger'
import type { GithubRepository, Project } from '@code-whiskers/whiskers-domain'
import { githubAsApp, type InstallationSource } from '../github-access'
import { GITHUB_ANSWER_MS, inTime } from '../review'
import { SECOND_MS } from '../shared/time'
import { askByName } from './ask'
import {
  ASKED_WITHIN_MS,
  MAX_QUESTIONS,
  MAX_QUESTIONS_OF_ONE,
  SILENCE_WAIT_SECONDS,
} from './constants'
import { lookSoonAt } from './hints'
import { homesLetIn } from './homes'
import { linkOf, withReviewedId } from './links'
import type { NameWord, ProjectLink } from './types'
import { homeOf, isHomeOf, isOutdated, nameOf } from './utils'

const logger = createLogger('whiskers-renames')
const NOT_SHOWN = new Error('GitHub shows this account no such repository')

/** Answers under way, and each yes for a while. A no is not kept: the next rename may turn it. */
const words = new Map<string, { at: number; word: Promise<NameWord> }>()
let questions: { projectId: string; at: number }[] = []

/** Until GitHub may be asked again. Anyone who reads a client key can make up names. */
function secondsToWait(projectId: string, now: number): number {
  questions = questions.filter(({ at }) => now - at < ASKED_WITHIN_MS)
  const own = questions.filter((one) => one.projectId === projectId)
  const isCrowded = own.length >= MAX_QUESTIONS_OF_ONE
  const [oldest] = isCrowded ? own : questions.length >= MAX_QUESTIONS ? questions : []
  return oldest ? Math.ceil((oldest.at + ASKED_WITHIN_MS - now) / SECOND_MS) : 0
}

/**
 * The repository of the link, if it is the one that goes by `name` too. GitHub leads there from
 * every name it had. Asked are the account of the link and the one in the name, or any for a public
 * repository of neither; at once, so that a refusal takes as long wherever the name is from. Throws
 * when GitHub did not say.
 */
async function askForOwn(
  source: InstallationSource,
  link: ProjectLink,
  name: string,
): Promise<GithubRepository | null> {
  const homes = await homesLetIn(source)
  const own = homeOf(link, homes)
  const names = link.id === null ? [name, link.slug] : [name]
  const near = homes.filter((home) => home === own || isHomeOf(home, nameOf(name).owner))
  const asked = (near.length > 0 ? near : homes.slice(0, 1)).map(async ({ installationId }) => {
    const answers = await askByName(await source.octokitFor(installationId), names)
    const today = answers.get(name)
    const id = link.id ?? answers.get(link.slug)?.id
    if (!today || id === undefined) throw NOT_SHOWN
    return today.id === id ? today : null
  })
  return await Promise.any(asked).catch(({ errors }: AggregateError) => {
    const silence = errors.find((error) => error !== NOT_SHOWN)
    if (silence) throw silence
    return null
  })
}

async function hearWord(link: ProjectLink, name: string): Promise<NameWord> {
  const source = githubAsApp()
  if (!source) return { is: 'another' }
  try {
    const asked = askForOwn(source, await withReviewedId(link), name)
    const today = await inTime(asked, GITHUB_ANSWER_MS)
    if (!today) return { is: 'another' }
    if (isOutdated({ known: link, today })) lookSoonAt(today.owner.id)
    return { is: 'own' }
  } catch (error) {
    logger.warn({ projectId: link.projectId, err: error }, 'GitHub does not say whose name it is')
    return { is: 'unsaid', waitSeconds: SILENCE_WAIT_SECONDS }
  }
}

/** Whether a name is one of the project's repository, before or after a rename: only GitHub knows. */
export async function whoseName(project: Project, name: string): Promise<NameWord> {
  const link = linkOf(project)
  if (!link) return { is: 'another' }
  const now = Date.now()
  for (const [key, { at }] of words) if (now - at > ASKED_WITHIN_MS) words.delete(key)
  const key = `${project.id} ${link.slug} ${name}`.toLowerCase()
  const known = words.get(key)
  if (known) return await known.word

  const waitSeconds = secondsToWait(project.id, now)
  if (waitSeconds > 0) return { is: 'crowded', waitSeconds }
  questions.push({ projectId: project.id, at: now })
  const word = hearWord(link, name)
  words.set(key, { at: now, word })
  const heard = await word
  if (heard.is !== 'own') words.delete(key)
  return heard
}
