import type { LlmRuling } from '@code-whiskers/whiskers-domain'
import { fetchPrHeadSha, type PrRef } from '../github'
import { sourceLines } from '../grounding'
import { askForRuling } from './ask'
import { rulingPrompt } from './prompt'
import { provenAt, repositoryPath } from './proof'
import { readAtHead, readDispute } from './read'
import type { Dispute, ProvenLine, Ruled } from './types'
import { inOneLine } from './utils'

/**
 * Where the line a withdrawal rests on stands in the code now. A push while it was being checked
 * may have moved it, not removed it.
 */
async function proofOf(
  ref: PrRef,
  checkedSha: string,
  { file, line, evidence }: LlmRuling,
): Promise<ProvenLine | null> {
  if (!file || !evidence) return null
  const path = repositoryPath(file)
  const headSha = await fetchPrHeadSha(ref)
  const source = await readAtHead(ref, path, headSha)
  if (source === null) return null
  const near = headSha === checkedSha ? line : null
  const at = provenAt(sourceLines(source), { file: path, line: near, evidence })
  return at === null ? null : { file: path, line: at, headSha }
}

/**
 * One look at a finding a coding agent disputes, at one model call. It is withdrawn only on a line
 * that is in the code; anything else leaves it open.
 */
export async function ruleOnDispute(ref: PrRef, headSha: string, dispute: Dispute): Promise<Ruled> {
  const question = rulingPrompt(await readDispute(ref, headSha, dispute))
  const answer = await askForRuling({ owner: ref.owner, repo: ref.repo, headSha }, question)
  const reason = inOneLine(answer.reason)
  if (answer.ruling === 'stands') return { outcome: 'stands', reason }
  const proof = await proofOf(ref, headSha, answer)
  return proof ? { outcome: 'withdrawn', reason, proof } : { outcome: 'unproven' }
}
