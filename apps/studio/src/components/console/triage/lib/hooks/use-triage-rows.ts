import { useMembers, useViewer } from '../../../shared/console-data'
import type { TriageModel, TriageRows } from '../types'
import { rowLine } from '../utils'
import { useLeavingRows } from './use-leaving-rows'

/** The rows with the people in them: who has it, and who decided. */
export function useTriageRows({ bucket, entries, view, words }: TriageModel): TriageRows {
  const rows = useLeavingRows(entries, `${view}|${words}`)
  const members = useMembers()
  const viewerId = useViewer()?.id

  return {
    rows,
    lineOf: (entry) => rowLine(entry, viewerId),
    // In the list of what is mine, my own face on every row says nothing.
    assigneeOf: ({ status }) =>
      bucket === 'assigned' ? undefined : members.find(({ id }) => id === status.assigneeUserId),
  }
}
