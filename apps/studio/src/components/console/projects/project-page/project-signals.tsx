import { Panel, Section } from '@/components/shared/page'
import { type ProjectSectionProps, signalRowsOf } from './lib'
import { ProjectSignalRow } from './project-signal-row'

export function ProjectSignals({ project }: ProjectSectionProps) {
  return (
    <Section title="What arrives">
      <Panel isFlush>
        {signalRowsOf(project).map((row) => (
          <ProjectSignalRow key={row.label} projectId={project.id} row={row} />
        ))}
      </Panel>
    </Section>
  )
}
