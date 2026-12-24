import { pathOf, sectionsOf } from '../chunk'
import { fetchFileAtRef, fetchPrDiff, type PrRef } from '../github'
import { isTransient } from '../retry'
import type { HttpFailure } from '../types'
import { MAX_CHANGE_CHARS, MAX_NAMED_FILES } from './constants'
import { excerptOf } from './excerpt'
import { namedPlaces, pathsOf } from './places'
import type { Dispute, RulingInput } from './types'

/** Null for a file that is not there or cannot be shown; a GitHub that is down is an error. */
export async function readAtHead(
  ref: PrRef,
  path: string,
  headSha: string,
): Promise<string | null> {
  try {
    return await fetchFileAtRef(ref, path, headSha)
  } catch (error) {
    const { status } = (error ?? {}) as HttpFailure
    if (status !== undefined && isTransient(error)) throw error
    return null
  }
}

/** Collects the code a dispute is about, as it is at `headSha`. */
export async function readDispute(
  ref: PrRef,
  headSha: string,
  dispute: Dispute,
): Promise<RulingInput> {
  const { finding, message } = dispute
  const sections = sectionsOf(await fetchPrDiff(ref))
  const changed = sections.map(pathOf)
  const sources = new Map<string, { source: string | null; lines: number[] }>()

  const look = async (path: string, lines: number[]): Promise<boolean> => {
    const known = sources.get(path) ?? { source: await readAtHead(ref, path, headSha), lines: [] }
    sources.set(path, { ...known, lines: [...known.lines, ...lines] })
    return known.source !== null
  }
  const findAny = async (paths: string[], lines: number[]): Promise<boolean> => {
    for (const path of paths) if (await look(path, lines)) return true
    return false
  }

  await look(finding.file, finding.line === null ? [] : [finding.line])
  const missing: string[] = []
  for (const { path, lines } of namedPlaces(message).slice(0, MAX_NAMED_FILES)) {
    if (!(await findAny(pathsOf(path, finding.file, changed), lines))) missing.push(path)
  }
  return {
    ...dispute,
    files: [...sources].flatMap(([path, { source, lines }]) =>
      source === null ? [] : [{ path, text: excerptOf(source, lines) }],
    ),
    missing,
    change: (sections.find((section) => pathOf(section) === finding.file) ?? '').slice(
      0,
      MAX_CHANGE_CHARS,
    ),
  }
}
