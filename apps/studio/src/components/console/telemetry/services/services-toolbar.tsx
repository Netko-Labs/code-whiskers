import { SortMenu, Toolbar, ToolbarSearch, ToolbarSpacer } from '@/components/shared/toolbar'
import { ScopePicker } from '../../scope-picker'
import { RangePicker } from '../shared/range-picker'
import { EnvironmentPicker } from '../shared/source-menus'
import { SERVICE_SORTS, SERVICES_RANGE_FALLBACK, type ServicesToolbarProps } from './lib'

export function ServicesToolbar({ state, needle, onNeedle }: ServicesToolbarProps) {
  const { search, window, update } = state

  return (
    <Toolbar className="max-md:static">
      <ScopePicker />
      <EnvironmentPicker
        window={window}
        value={search.environment}
        onChange={(environment) => update({ environment })}
      />
      <ToolbarSpacer />
      <ToolbarSearch
        value={needle}
        onValueChange={onNeedle}
        placeholder="Find a service…"
        className="@min-[0px]/toolbar:basis-28"
      />
      <SortMenu
        value={search.sort ?? 'failing'}
        options={SERVICE_SORTS}
        onValueChange={(sort) => update({ sort: sort === 'failing' ? undefined : sort })}
      />
      <RangePicker search={search} fallback={SERVICES_RANGE_FALLBACK} onChange={update} />
    </Toolbar>
  )
}
