import type { LoopLayer, LoopStack } from '@code-whiskers/studio-domain'
import { UNREAD_STATUSES } from './constants'
import { whatIsUnread } from './gap'
import { LAYER_LACKS } from './values'

export const named = (checks: string[] = []) => (checks.length > 0 ? `: ${checks.join(', ')}` : '')

const numberOf = ({ pr }: LoopLayer) => pr.slice(pr.indexOf('#'))

/** What no waiting changes, as the end of "#105 …"; null when there is nothing. */
function barTo({ pullState, isOpen, verdict, ci, failingChecks }: LoopLayer): string | null {
  if (pullState === 'closed') return LAYER_LACKS.closed
  if (!isOpen) return LAYER_LACKS.draft
  if (verdict === 'needs_human') return LAYER_LACKS.person
  if (ci !== 'failing') return null
  return `has failing CI${named(failingChecks)}; fix it there, then rebase the layers above it`
}

/** What a layer lacks and what to do there, as the end of "#105 …"; null when it is ready. */
function lackOf(layer: LoopLayer): string | null {
  if (layer.isReady) return null
  const { verdict, incomplete, isOpen } = layer
  const bar = barTo(layer)
  if (!isOpen) return bar
  if (!layer.isCurrentHead) return LAYER_LACKS.review
  if (verdict !== 'mergeable' && verdict !== 'needs_human') {
    return incomplete
      ? `has the verdict ${verdict}, and ${whatIsUnread(incomplete)}`
      : LAYER_LACKS.fix
  }
  if (bar) return bar
  if (!layer.isInLayerAbove) return LAYER_LACKS.rebase
  if (layer.ci === 'pending') {
    return layer.pendingChecks?.length
      ? `has CI still running${named(layer.pendingChecks)}`
      : 'has CI that has not begun or is still running'
  }
  return `has something failing or still running that GitHub does not name (${UNREAD_STATUSES})`
}

function firstBelow(
  stack: LoopStack | undefined,
  problemOf: (layer: LoopLayer) => string | null,
): string | null {
  for (const layer of stack?.below ?? []) {
    const problem = problemOf(layer)
    if (problem) return `${numberOf(layer)} below it ${problem}`
  }
  return null
}

/** The lowest layer that holds the merge: what is fixed there goes up into all the others. */
export const whatHoldsIt = (stack?: LoopStack) => firstBelow(stack, lackOf)

/** The same for a merge left to GitHub, which waits for everything that may still come. */
export const whatBarsIt = (stack?: LoopStack) => firstBelow(stack, barTo)

/** "#105 and #106", what is merged with it; empty when nothing is. */
export function namesBelow(stack?: LoopStack): string {
  const names = stack?.below.map(numberOf) ?? []
  const last = names.pop() ?? ''
  return names.length > 0 ? `${names.join(', ')} and ${last}` : last
}

/** The stack as an agent reads it: a line for each layer that is merged with this one. */
export const stackReport = ({ number, position, base, below }: LoopStack) => ({
  number,
  position,
  base,
  below: below.map((layer) => `${numberOf(layer)} ${lackOf(layer) ?? 'is ready'}`),
})
