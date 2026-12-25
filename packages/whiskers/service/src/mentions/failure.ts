import { createLogger } from '@code-whiskers/logger'
import { whiskersEnvConfig } from '@code-whiskers/whiskers-config'
import { type Asked, failureKindOf, failureReasonOf, type PrRef, replyWhereAsked } from '../review'
import { FAILURE_NEXT_STEP, NOT_DONE } from './constants'
import type { RequestKind } from './types'

const logger = createLogger('whiskers-mentions')

function howToRepeat(command: RequestKind): string {
  if (command === 'question') return 'ask again'
  if (command === 'ruling') return 'disagree again'
  return `ask again with \`@${whiskersEnvConfig.github.botHandle} ${command}\``
}

function describeFailure(command: RequestKind, error: unknown): string {
  const { app } = whiskersEnvConfig
  const settings = `[Settings](${new URL('/console/settings/general', app.webBaseUrl)})`
  const next = FAILURE_NEXT_STEP[failureKindOf(error)]
    .replace('{again}', howToRepeat(command))
    .replace('{settings}', settings)
  return `${NOT_DONE[command]}: ${failureReasonOf(error)}. ${next}`
}

/** Says where it was asked that a request came to nothing, why, and what to do. Never throws. */
export async function tellFailure(
  ref: PrRef,
  asked: Asked,
  command: RequestKind,
  error: unknown,
  marker = '',
): Promise<void> {
  try {
    await replyWhereAsked(ref, asked, `${describeFailure(command, error)}${marker}`)
  } catch (unsaid) {
    logger.warn(
      { ...ref, command, err: unsaid instanceof Error ? unsaid.message : String(unsaid) },
      'failure not told on the pull request',
    )
  }
}
