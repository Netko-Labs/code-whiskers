import { FilterChips } from '@/components/shared/toolbar'
import { FACETS, type IssueListChipsProps } from './lib'

/** The values that narrow the list, on a line of their own: the menus above only count them. */
export function IssueListChips({ search, update }: IssueListChipsProps) {
  const chips = FACETS.flatMap(({ key, label }) => {
    const value = search[key]
    return value ? [{ key, label, value, onRemove: () => update({ [key]: undefined }) }] : []
  })
  if (chips.length === 0) return null

  return (
    <FilterChips
      chips={chips}
      onClearAll={() => update({ environment: undefined, release: undefined })}
      className="border-border border-b px-gutter py-2"
    />
  )
}
