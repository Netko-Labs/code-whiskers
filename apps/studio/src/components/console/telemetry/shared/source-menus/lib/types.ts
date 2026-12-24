import type { MenuOption } from '@/components/shared/toolbar'
import type { WhiskersService, WindowSpec } from '@/integrations/whiskers'

export type SourceSignal = 'logs' | 'spans'

export type SourcePatch = {
  service?: string | undefined
  environment?: string | undefined
}

export type SourceMenusProps = {
  /** What the page lists; a service that never sent any of it is left out. */
  signal: SourceSignal
  window: WindowSpec
  service: string | undefined
  environment: string | undefined
  onChange: (patch: SourcePatch) => void
}

export type EnvironmentMenuProps = {
  value: string | undefined
  options: MenuOption[]
  onChange: (value: string | undefined) => void
}

export type EnvironmentPickerProps = Omit<EnvironmentMenuProps, 'options'> & {
  window: WindowSpec
}

/** The services, as far as they could be read. */
export type ServicesRead = {
  data: WhiskersService[] | undefined
  isError: boolean
}

export type Sources = {
  services: MenuOption[]
  environments: MenuOption[]
}

export type SourcesState = Sources & {
  note: string | undefined
}
