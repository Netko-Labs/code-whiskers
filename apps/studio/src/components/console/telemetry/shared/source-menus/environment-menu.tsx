import { IconServer2 } from '@tabler/icons-react'
import { FacetMenu } from '@/components/shared/toolbar'
import type { EnvironmentMenuProps } from './lib'

/** Only there once an exporter names an environment, or while one is chosen. */
export function EnvironmentMenu({ value, options, onChange }: EnvironmentMenuProps) {
  if (options.length === 0 && !value) return null
  return (
    <FacetMenu
      label="Environment"
      allLabel="All environments"
      icon={IconServer2}
      value={value}
      options={options}
      onChange={onChange}
    />
  )
}
