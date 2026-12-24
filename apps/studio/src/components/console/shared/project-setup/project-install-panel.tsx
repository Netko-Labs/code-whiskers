import { useState } from 'react'
import { DEFAULT_PLATFORM, type PlatformId, type ProjectInstallPanelProps } from './lib'
import { ProjectGuide } from './project-guide'

/** For a list with nothing in it yet: the project's setup guide, right where its errors will be. */
export function ProjectInstallPanel({ project }: ProjectInstallPanelProps) {
  const [platform, setPlatform] = useState<PlatformId>(DEFAULT_PLATFORM)

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 font-semibold text-foreground text-title">
          {project.name} has not sent anything yet
        </h2>
        <p className="m-0 text-muted-foreground text-ui">
          Copy the steps, run the app, and its first error lands here.
        </p>
      </div>
      <ProjectGuide project={project} platform={platform} onPlatform={setPlatform} />
    </section>
  )
}
