import { GITHUB_WAITS_MS, MACHINE_WAITS_MS, READER_WAITS_MS, WRITER_WAITS_MS } from './constants'
import type { Waiting } from './types'

/** Only people and their scripts ask under `/v1`; every other door is a machine's. */
export function waitingOf({ method, url }: Request): Waiting {
  const { pathname } = new URL(url)
  if (pathname.startsWith('/v1/')) {
    return { waitMs: method === 'GET' ? READER_WAITS_MS : WRITER_WAITS_MS, isMachine: false }
  }
  const isGithub = pathname.startsWith('/webhooks/')
  return { waitMs: isGithub ? GITHUB_WAITS_MS : MACHINE_WAITS_MS, isMachine: true }
}

/** Limits the silence before an answer and not the answer: what has begun may take its time. */
export async function answerWithin(
  waitMs: number,
  ask: (signal: AbortSignal) => Promise<Response>,
): Promise<Response> {
  const late = new AbortController()
  const reason = new DOMException(`no answer in ${waitMs / 1_000} s`, 'TimeoutError')
  const timer = setTimeout(() => late.abort(reason), waitMs)
  try {
    return await ask(late.signal)
  } finally {
    clearTimeout(timer)
  }
}
