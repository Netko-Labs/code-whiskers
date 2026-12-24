import { IconBoxMultiple } from '@tabler/icons-react'
import { FacetMenu } from '@/components/shared/toolbar'
import { EnvironmentMenu } from './environment-menu'
import { type SourceMenusProps, useSources } from './lib'

/** Which service, and where it runs. */
export function SourceMenus({ signal, window, service, environment, onChange }: SourceMenusProps) {
  const sources = useSources({ signal, window, service })

  return (
    <>
      <FacetMenu
        label="Service"
        allLabel="All services"
        icon={IconBoxMultiple}
        value={service}
        options={sources.services}
        note={sources.note}
        onChange={(next) => onChange({ service: next })}
      />
      <EnvironmentMenu
        value={environment}
        options={sources.environments}
        onChange={(next) => onChange({ environment: next })}
      />
    </>
  )
}
