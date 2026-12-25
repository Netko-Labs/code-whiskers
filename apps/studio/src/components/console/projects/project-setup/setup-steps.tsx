import { useState } from 'react'
import { ProjectAlerts } from '../../alerts'
import { firstPlatformOf, ProjectGuide } from '../../shared/project-setup'
import { type SetupStepsProps, useSetupPlatform } from './lib'

/** What the project sent before the page opened picks the steps; what lands later moves nothing. */
export function SetupSteps({ project, search }: SetupStepsProps) {
  const [first] = useState(() => firstPlatformOf(project))
  const setPlatform = useSetupPlatform(project.id)
  const platform = search.platform ?? first

  return (
    <>
      <ProjectGuide project={project} platform={platform} onPlatform={setPlatform} />
      <ProjectAlerts project={project} isTelemetry={platform === 'otlp'} />
    </>
  )
}
