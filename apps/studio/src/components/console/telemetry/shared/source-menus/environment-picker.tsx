import { useQuery } from '@tanstack/react-query'
import { whiskersServicesQuery } from '@/integrations/whiskers'
import { useConsoleScope } from '../../../shared/console-scope'
import { EnvironmentMenu } from './environment-menu'
import { type EnvironmentPickerProps, environmentsOf } from './lib'

/** Every environment anything reported from in the window, for a page that lists the services. */
export function EnvironmentPicker({ window, value, onChange }: EnvironmentPickerProps) {
  const { projectIds } = useConsoleScope()
  const { data } = useQuery({ ...whiskersServicesQuery(projectIds, window), retry: false })

  return <EnvironmentMenu value={value} options={environmentsOf(data ?? [])} onChange={onChange} />
}
