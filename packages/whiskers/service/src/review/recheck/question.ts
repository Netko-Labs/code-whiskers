import { isReviewable, pathOf, sectionsOf } from '../chunk'
import { shareByNeed } from '../long-text'
import { rowsNewestFirst, withAnswered } from '../loop'
import { findingTextOf } from '../render'
import { namedPlaces, pathsOf } from '../ruling'
import { changeSince } from './change'
import { MAX_CODE_CHARS, MAX_NAMED_PLACES, MAX_SHOWN_FILES } from './constants'
import { numbered } from './source'
import type {
  AskedBlocker,
  HeadSource,
  OpenBlocker,
  RecheckInput,
  RecheckQuestion,
  SourceReader,
} from './types'
import { claimText, quoted, remarksUnder } from './utils'

/** The blocker in the words it was last raised with, else in those of its comment. */
function asked(blocker: OpenBlocker, { history }: RecheckInput): AskedBlocker {
  const { thread } = blocker
  const stored =
    blocker.row ??
    rowsNewestFirst(withAnswered(history)).find(
      ({ fingerprint }) => fingerprint !== null && fingerprint === thread.fingerprint,
    )
  const { body, suggestion, doneWhen } = stored ?? findingTextOf(thread.comment ?? '')
  return {
    ...blocker,
    claim: { title: stored?.title ?? thread.title, body, suggestion, doneWhen },
    round: thread.round ?? stored?.sinceRound ?? null,
  }
}

/** Where to look beside the blocker's own place: what the question quotes about it may name others. */
function namedBy({ claim, thread }: AskedBlocker) {
  const said = [...(thread.agentReplies?.slice(-1) ?? []), ...remarksUnder(thread).toReversed()]
  const answers = said.map(({ body }) => quoted(body))
  return namedPlaces([...answers, claimText(claim)].join('\n')).slice(0, MAX_NAMED_PLACES)
}

/** Collects what the question about these blockers rests on, as it is at the head. */
export async function gatherQuestion(
  blockers: OpenBlocker[],
  input: RecheckInput,
  read: SourceReader,
): Promise<RecheckQuestion> {
  const all = blockers.map((blocker) => asked(blocker, input))
  const changed = sectionsOf(input.diff).map(pathOf)
  const found = new Map<string, { source: HeadSource; lines: number[] }>()
  const missing = new Set<string>()
  const looked = new Set<string>()
  const look = async (paths: string[], lines: number[]): Promise<void> => {
    const reviewed = paths.filter((path) => isReviewable(path, input.unreviewedPaths))
    for (const path of reviewed) {
      // Only what was looked for and is not there may be called missing.
      if (!looked.has(path) && looked.size >= MAX_SHOWN_FILES) return
      looked.add(path)
      const source = await read(path)
      if (!source) continue
      found.set(path, { source, lines: [...(found.get(path)?.lines ?? []), ...lines] })
      return
    }
    if (paths[0] && reviewed.length === paths.length) missing.add(paths[0])
  }

  for (const { thread, around } of all) await look([thread.path], around)
  for (const blocker of all) {
    for (const { path, lines } of namedBy(blocker)) {
      await look(pathsOf(path, blocker.thread.path, changed), lines)
    }
  }
  const files = [...found].map(([path, { source, lines }]) => ({
    path,
    show: (room: number) => numbered(source, lines, room),
  }))
  const needs = files.map(({ show }) => show(MAX_CODE_CHARS).length)
  const rooms = shareByNeed(needs, MAX_CODE_CHARS)
  return {
    asked: all,
    files: files.map(({ path, show }, at) => ({ path, text: show(rooms[at] ?? 0) })),
    missing: [...missing],
    change: await changeSince(blockers, input),
  }
}
