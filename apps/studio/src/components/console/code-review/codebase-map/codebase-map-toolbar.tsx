import { IconAlertTriangle } from '@tabler/icons-react'
import {
  ClearFilters,
  FilterToggle,
  Toolbar,
  ToolbarSearch,
  ToolbarSpacer,
} from '@/components/shared/toolbar'
import { ScopePicker } from '../../scope-picker'
import type { CodebaseMapToolbarProps } from './lib'

export function CodebaseMapToolbar({ filter }: CodebaseMapToolbarProps) {
  return (
    <Toolbar>
      <ScopePicker />
      <FilterToggle
        label="Critical and high"
        icon={IconAlertTriangle}
        title="Directories with a finding that held a merge"
        isOnly
        isOn={filter.isBlockingOnly}
        onToggle={filter.toggleBlocking}
      />
      <ClearFilters isShown={filter.isFiltered} onClear={filter.clear} />
      <ToolbarSpacer />
      <ToolbarSearch
        value={filter.query}
        onValueChange={filter.setQuery}
        placeholder="Directory or owner…"
      />
    </Toolbar>
  )
}
