import { McpMemorySearchInputSchema, McpMemoryWriteInputSchema } from '@code-whiskers/studio-domain'
import { learnMemoryNote } from '../mutations/memory'
import { getMemoryForRepository } from '../queries/memory'
import { realtimeBus } from '../realtime'
import { MEMORY_SEARCH_LIMIT, READ_ONLY_KEY } from './constants'
import type { McpCaller, ToolRegistry } from './types'
import { accessibleRepository, fail, globMatches, ok } from './utils'

export function registerMemoryTools(server: ToolRegistry, caller: McpCaller): void {
  server.registerTool(
    'memory_search',
    {
      title: 'Search repository memory',
      description: `Notes CodeWhiskers keeps about a repository: rules (breaking one blocks the merge), don't-flag, lessons from past bugs, context and preferences. Pass the files you will touch as paths to get the ones that apply there; the words of query only rank them. Answers { total, truncated, notes }: total counts every note that applies, notes holds the best ${MEMORY_SEARCH_LIMIT} at most. When truncated is true, ask again with fewer files or other words.`,
      inputSchema: McpMemorySearchInputSchema,
      annotations: { readOnlyHint: true },
    },
    async ({ repo, query, paths }) => {
      if (!(await accessibleRepository(caller.userId, repo))) return fail(`No access to ${repo}.`)
      const notes = await getMemoryForRepository(repo, query)
      const relevant = notes.filter((note) => globMatches(note.paths, paths))
      return ok({
        total: relevant.length,
        truncated: relevant.length > MEMORY_SEARCH_LIMIT,
        notes: relevant
          .slice(0, MEMORY_SEARCH_LIMIT)
          .map(({ id, kind, body, paths: scope }) => ({ id, kind, body, paths: scope })),
      })
    },
  )

  server.registerTool(
    'memory_write',
    {
      title: 'Add context to memory',
      description:
        'Records how part of the codebase works (e.g. "jobs/ runs on a cron, never inside a request") so later reviews read it. Context only: rules and don\'t-flag notes stay with people. It applies at once and a person can undo it.',
      inputSchema: McpMemoryWriteInputSchema,
    },
    async ({ repo, body, paths }) => {
      if (caller.scope !== 'loop') return fail(READ_ONLY_KEY)
      if (!(await accessibleRepository(caller.userId, repo))) return fail(`No access to ${repo}.`)
      const note = await learnMemoryNote({
        repo,
        kind: 'context',
        body,
        paths,
        source: 'agent',
        actor: `${caller.name} (agent)`,
      })
      if (!note) return fail(`Unknown repository ${repo}.`)
      realtimeBus.publish(['memory'])
      return ok({ id: note.id, kind: 'context', status: 'active' })
    },
  )
}
