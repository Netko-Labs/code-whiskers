import { expect, test } from 'bun:test'
import { SIGNED_WRITES } from './constants'

/** Every write to GitHub in this package, and whose name the answer carries. */
const ANSWERED_WITH: Record<string, string> = {
  'POST /repos/{owner}/{repo}/check-runs': 'ours',
  'POST /repos/{owner}/{repo}/issues/{issue_number}/comments': 'ours',
  'POST /repos/{owner}/{repo}/issues/comments/{comment_id}/reactions': 'ours',
  'POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews': 'ours',
  'POST /repos/{owner}/{repo}/pulls/{pull_number}/comments/{comment_id}/replies': 'ours',
  'POST /repos/{owner}/{repo}/pulls/comments/{comment_id}/reactions': 'ours',
  'PATCH /repos/{owner}/{repo}/check-runs/{check_run_id}': 'the App that made the check',
  'PATCH /repos/{owner}/{repo}/issues/comments/{comment_id}': 'the author of the comment',
  'PUT /repos/{owner}/{repo}/pulls/{pull_number}/reviews/{review_id}/dismissals':
    'the author of the review',
  'PUT /repos/{owner}/{repo}/pulls/{pull_number}/merge': 'none',
  'PUT /repos/{owner}/{repo}/pulls/{pull_number}/merge-async': 'none',
  'DELETE /repos/{owner}/{repo}/issues/comments/{comment_id}': 'none',
  'POST /app/installations/{installation_id}/access_tokens': 'none',
  'POST /app/hook/deliveries/{delivery_id}/attempts': 'none',
}
const SRC = `${import.meta.dir}/../..`
const WRITE = /'((?:POST|PUT|PATCH|DELETE) \/(?:repos|app)\/[^']+)'/g

async function writesInSource(): Promise<string[]> {
  const routes = new Set<string>()
  for await (const file of new Bun.Glob('**/*.ts').scan(SRC)) {
    if (file.endsWith('.test.ts') || file === 'review/github/constants.ts') continue
    const source = await Bun.file(`${SRC}/${file}`).text()
    for (const [, route = ''] of source.matchAll(WRITE)) routes.add(route)
  }
  return [...routes].toSorted()
}

test('somebody has said of every write whose name its answer carries', async () => {
  expect(await writesInSource()).toEqual(Object.keys(ANSWERED_WITH).toSorted())
})

test('the App takes its name from the answers that carry its own, and from no other', () => {
  const ours = Object.keys(ANSWERED_WITH).filter((route) => ANSWERED_WITH[route] === 'ours')
  expect([...SIGNED_WRITES].toSorted()).toEqual(ours.toSorted())
})
