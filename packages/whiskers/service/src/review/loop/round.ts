import type { LlmFinding } from '@code-whiskers/whiskers-domain'
import { type CheckedBlocker, isLetGo, type Ruling } from '../recheck'
import { closestTo, isNearby, isOpenBlocker, threadClaim } from '../settle'
import type { ClosedRound, PriorThread, ReviewedFinding } from '../types'
import { carry } from './carry'
import { SEVERITY_RANK } from './constants'
import {
  createFingerprintClaim,
  findingFingerprint,
  identityOfFinding,
  identityOfThread,
  lineageOf,
} from './fingerprint'
import { limitLoop } from './limits'
import type { FingerprintClaim, RoundInput } from './types'
import { loopVerdict } from './verdict'

function matchingThread(finding: LlmFinding, threads: PriorThread[]): PriorThread | undefined {
  const standing = threads.filter((thread) => !thread.isFixed)
  return closestTo(finding, standing, threadClaim) ?? closestTo(finding, threads, threadClaim)
}

/** A repeat the model now rates lower still reads as the blocker it is about. */
function severityOf(finding: LlmFinding, shown: PriorThread['severity'] | undefined) {
  if (!shown) return finding.severity
  return SEVERITY_RANK[shown] > SEVERITY_RANK[finding.severity] ? shown : finding.severity
}

function recheckOf(ruling?: Ruling): Pick<ReviewedFinding, 'recheck' | 'recheckReason'> {
  return ruling?.outcome === 'open' || ruling?.outcome === 'unchecked'
    ? { recheck: ruling.outcome, recheckReason: ruling.reason }
    : { recheck: null, recheckReason: null }
}

function track(
  finding: LlmFinding,
  isFresh: boolean,
  input: RoundInput,
  claim: FingerprintClaim,
): ReviewedFinding {
  const lineage = lineageOf(input.ref)
  // A new one is known here if this file had it before, whatever the files beside it have.
  const isKnownIn = (file: string) => !isFresh || file === finding.file
  const threads = input.priorThreads.filter(({ path }) => isKnownIn(path))
  const rows = input.previous.filter(({ file }) => isKnownIn(file))
  const blocker = input.checked.find(({ raised }) => raised.includes(finding))
  const thread = blocker?.thread ?? matchingThread(finding, threads)
  const isShown = thread !== undefined && !thread.isOutdated && isOpenBlocker(thread)
  const prior = thread ? undefined : closestTo(finding, rows, (row) => row)
  const identity = thread
    ? identityOfThread(thread, input.previous, lineage, input.round)
    : prior && identityOfFinding(prior, lineage, input.round)
  return {
    ...finding,
    severity: severityOf(finding, blocker || isShown ? thread?.severity : null),
    fingerprint: claim(
      identity?.fingerprint ?? findingFingerprint(lineage, finding.file, finding.title),
      finding,
    ),
    sinceRound: identity?.sinceRound ?? input.round,
    threadUrl: isFresh ? null : (thread?.url ?? prior?.threadUrl ?? null),
    ...recheckOf(blocker?.ruling),
  }
}

/**
 * A finding raised again where its blocker was is answered by the ruling on that. One in another
 * place is a problem of its own, and gets an id and a conversation of its own.
 */
function raisedElsewhere(letGo: CheckedBlocker[]): ReadonlySet<LlmFinding> {
  return new Set(
    letGo.flatMap(({ thread, raised }) => {
      const claim = threadClaim(thread)
      return raised.filter(
        (finding) =>
          finding.file !== claim.file || (claim.line !== null && !isNearby(finding, claim)),
      )
    }),
  )
}

/** Worded like a blocker that still stands in another file: the same mistake, made here too. */
function raisedBeside({ checked, repeated, priorThreads }: RoundInput): LlmFinding[] {
  const spoken = new Set(checked.flatMap(({ raised }) => raised))
  return repeated.filter((finding) => {
    const thread = spoken.has(finding) ? undefined : matchingThread(finding, priorThreads)
    return thread !== undefined && thread.path !== finding.file && isOpenBlocker(thread)
  })
}

/**
 * Gives every open finding its id across rounds, keeps the blockers of earlier rounds that nothing
 * settled, names those the code settled, and says where the loop stands.
 */
export function closeRound(all: RoundInput): ClosedRound {
  const { ref, round } = all
  const lineage = lineageOf(ref)
  const claim = createFingerprintClaim(lineage)
  const idOf = (thread: PriorThread) =>
    identityOfThread(thread, all.previous, lineage, round).fingerprint
  const letGo = all.checked.filter(({ ruling }) => isLetGo(ruling))
  const spent = new Set(letGo.map(({ thread }) => idOf(thread)))
  for (const { thread } of letGo) claim(idOf(thread), { file: thread.path, title: thread.title })
  const input: RoundInput = {
    ...all,
    checked: all.checked.filter(({ ruling }) => !isLetGo(ruling)),
    priorThreads: all.priorThreads.filter((thread) => !spent.has(idOf(thread))),
    previous: all.previous.filter(({ fingerprint }) => !spent.has(fingerprint ?? '')),
  }

  const elsewhere = new Set([...raisedElsewhere(letGo), ...raisedBeside(all)])
  const settled = new Set(letGo.flatMap(({ raised }) => raised).filter((f) => !elsewhere.has(f)))
  const raised = {
    fresh: [...all.fresh, ...all.repeated.filter((finding) => elsewhere.has(finding))],
    repeated: all.repeated.filter((finding) => !elsewhere.has(finding)),
  }
  const repeated = raised.repeated
    .filter((finding) => !settled.has(finding))
    .map((finding) => track(finding, false, input, claim))
  const carried = input.checked
    .filter((blocker) => blocker.raised.length === 0)
    .map(({ thread, ruling }) => ({ ...carry(thread, input, claim), ...recheckOf(ruling) }))
  const fresh = raised.fresh
    .filter((finding) => !settled.has(finding))
    .map((finding) => track(finding, true, input, claim))
  const findings = [...fresh, ...repeated, ...carried]
  const limited = limitLoop(
    loopVerdict(findings, input.isComplete),
    round,
    findings,
    // A round that settles something itself does not stand still.
    letGo.length > 0 ? [] : input.before,
    input.isTooLong,
  )
  const idsOf = (outcome: Ruling['outcome']) => [
    ...new Set(letGo.filter(({ ruling }) => ruling.outcome === outcome).map((b) => idOf(b.thread))),
  ]
  return {
    round,
    verdict: limited.verdict,
    humanReason: limited.humanReason,
    fresh,
    findings,
    ruled: all.checked.map(({ thread, ruling }) => ({ thread, ruling })),
    fixedFingerprints: idsOf('fixed'),
    withdrawnFingerprints: idsOf('withdrawn'),
  }
}
