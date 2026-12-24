import { SettingsRows, SettingsSection } from '../../shared/settings-ui'
import { type ProjectSectionProps, signalRowsOf } from './lib'
import { ProjectSignalRow } from './project-signal-row'

export function ProjectSignals({ project }: ProjectSectionProps) {
  return (
    <SettingsSection title="What arrives">
      <SettingsRows label="What arrives">
        {signalRowsOf(project).map((row) => (
          <ProjectSignalRow key={row.label} projectId={project.id} row={row} />
        ))}
      </SettingsRows>
    </SettingsSection>
  )
}
