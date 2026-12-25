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

/** Why studio, which answered with `status` if at all, did not keep something, and what to do. */
export function whyNotKept(command: RequestKind, status: number | null, repo: string): string {
  const { webBaseUrl } = whiskersEnvConfig.app
  const again = howToRepeat(command)
  if (status === 404) {
    return `the console does not know \`${repo}\` yet. Open [it](${webBaseUrl}) once, so that it reads the repositories from GitHub, then ${again}.`
  }
  if (status === null || status >= 500) {
    return `the console did not answer. In a few minutes, ${again}.`
  }
  return "the console refused it, and the worker's log says how."
}

async function say(
  ref: PrRef,
  asked: Asked,
  command: RequestKind,
  words: () => string,
): Promise<void> {
  try {
    await replyWhereAsked(ref, asked, words())
  } catch (unsaid) {
    logger.warn(
      { ...ref, command, err: unsaid instanceof Error ? unsaid.message : String(unsaid) },
      'failure not told on the pull request',
    )
  }
}

/** Says where it was asked that a request came to nothing, why, and what to do. Never throws. */
export async function tellFailure(
  ref: PrRef,
  asked: Asked,
  command: RequestKind,
  error: unknown,
  marker = '',
): Promise<void> {
  await say(ref, asked, command, () => `${describeFailure(command, error)}${marker}`)
}

/** The same for a request that is still being answered when its worker is replaced. */
export async function tellCutShort(
  ref: PrRef,
  asked: Asked,
  command: RequestKind,
  marker = '',
): Promise<void> {
  const words = `${NOT_DONE[command]}: the worker was replaced in the middle of it. In a minute, ${howToRepeat(command)}.`
  await say(ref, asked, command, () => `${words}${marker}`)
}
