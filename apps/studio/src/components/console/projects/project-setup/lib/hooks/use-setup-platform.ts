import { useNavigate } from '@tanstack/react-router'
import type { PlatformId } from '../../../../shared/project-setup'

/** The platform lives in the address, so a colleague can be sent the steps they need. */
export function useSetupPlatform(projectId: string): (platform: PlatformId) => void {
  const navigate = useNavigate()
  return (platform) =>
    void navigate({
      to: '/console/projects/$projectId/setup',
      params: { projectId },
      search: (previous) => ({ ...previous, platform }),
      replace: true,
      resetScroll: false,
    })
}
