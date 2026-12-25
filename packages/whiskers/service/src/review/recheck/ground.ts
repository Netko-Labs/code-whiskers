import { splitHidden } from '../render'
import { provenAt, repositoryPath } from '../ruling'
import { MAX_REASON_CHARS } from './constants'
import type { RecheckAnswer, Ruling, SourceReader } from './types'
import { CONTRADICTED, NO_REASON, NOT_RULED_ON, UNPROVEN } from './values'

/** Said in the bot's name and as an item of lists, so on one line and with nothing hidden in it. */
function reasonOf({ reason }: RecheckAnswer): string {
  const said = splitHidden(reason).said.replace(/\s+/g, ' ')
  return said.length > MAX_REASON_CHARS ? `${said.slice(0, MAX_REASON_CHARS - 1)}…` : said
}

/**
 * A ruling as far as the code bears it out. It lets go of the blocker only on a line that is in the
 * file now; without an answer, or with two that differ, nothing has shown that it is settled.
 */
export async function groundRuling(
  answers: RecheckAnswer[],
  headSha: string,
  read: SourceReader,
): Promise<Ruling> {
  const answer = answers.find(({ ruling }) => ruling === 'open') ?? answers[0]
  if (!answer) return { outcome: 'unchecked', reason: NOT_RULED_ON }
  const reason = reasonOf(answer)
  const { ruling, line, evidence } = answer
  if (ruling === 'open') return { outcome: 'open', reason: reason || NO_REASON }
  if (answers.some((other) => other.ruling !== ruling)) {
    return { outcome: 'unchecked', reason: CONTRADICTED }
  }
  const file = repositoryPath(answer.file ?? '')
  const source = file ? await read(file) : null
  const at = source && provenAt(source.lines, { file, line, evidence })
  if (!at) return { outcome: 'unchecked', reason: UNPROVEN }
  return { outcome: ruling, reason, proof: { file, line: at, headSha } }
}
