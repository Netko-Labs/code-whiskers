import { QuietWindow } from '../../shared/quiet-window'
import { type ExplorerPartProps, isLogSearchFiltered, LOG_RANGE_FALLBACK } from '../lib'

/** No lines, and so no patterns of them either. */
export function LogsQuiet({ explorer }: ExplorerPartProps) {
  const { search, clearFilters, update } = explorer
  return (
    <QuietWindow
      signal="logs"
      search={search}
      fallback={LOG_RANGE_FALLBACK}
      query={search.q}
      isFiltered={isLogSearchFiltered({ ...search, q: undefined })}
      onClear={clearFilters}
      onRange={update}
    />
  )
}
