import { CHECK_NAME } from '../constants'
import { octokitFor, type PrRef } from '../github'
import { MAX_SUMMARY_CHARS } from './constants'
import type { CheckRun } from './types'
import { inSeconds } from './utils'

const noteOn = (number: string | null) =>
  `This is about #${number}. It has the same head commit, and GitHub keeps one check for both.`

/**
 * Makes the last word on another pull request the newest run of their commit: the last one made, and
 * by its times the last to end, `endedAt`. An open one ends with the next verdict on its pull request.
 */
export async function sayAgain(
  { owner, repo }: PrRef,
  run: CheckRun,
  endedAt: Date,
): Promise<void> {
  const { external_id: number, head_sha, details_url, conclusion } = run
  const { title, summary, text } = run.output
  const note = noteOn(number)
  const said = summary?.startsWith(note) ? summary : `${note}\n\n${summary ?? ''}`
  // `stale` is GitHub's own word, for a run that was open for two weeks. It takes that from nobody.
  const isEnded = conclusion !== null && String(conclusion) !== 'stale'
  const times = { started_at: inSeconds(endedAt), completed_at: inSeconds(endedAt) }
  const octokit = await octokitFor(owner, repo)
  await octokit.request('POST /repos/{owner}/{repo}/check-runs', {
    owner,
    repo,
    name: CHECK_NAME,
    head_sha,
    ...(number && { external_id: number }),
    ...(details_url && { details_url }),
    ...(isEnded
      ? {
          ...times,
          status: 'completed' as const,
          conclusion,
          output: {
            title: title ?? '',
            summary: said.slice(0, MAX_SUMMARY_CHARS),
            ...(text && { text }),
          },
        }
      : {
          status: 'queued' as const,
          output: { title: `#${number} is to be reviewed first`, summary: note },
        }),
  })
}
