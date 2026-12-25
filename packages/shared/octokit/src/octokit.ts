import { Octokit } from 'octokit'
import { SILENT_AFTER_MS } from './constants'

async function fetchWhole(url: string, init: RequestInit): Promise<Response> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(SILENT_AFTER_MS) })
  // A write is done once GitHub says so, and would be sent again for the rest of its answer.
  if (init.method === 'GET') await response.clone().arrayBuffer()
  return response
}

/**
 * By itself Octokit takes an answer that breaks off for an empty one, so a diff or a list of checks
 * that did not arrive reads as "nothing there". This one fails, and asks again as after any error.
 */
export const StrictOctokit: typeof Octokit = Octokit.defaults({ request: { fetch: fetchWhole } })
