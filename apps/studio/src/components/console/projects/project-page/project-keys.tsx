import { useState } from 'react'
import { Panel, Section } from '@/components/shared/page'
import { KeyLabelForm } from './key-label-form'
import { type ProjectSectionProps, sortKeys, useKeyActions } from './lib'
import { ProjectKeyRow } from './project-key-row'

export function ProjectKeys({ project }: ProjectSectionProps) {
  const actions = useKeyActions(project)
  const [added, setAdded] = useState(0)
  const enabled = project.keys.filter((key) => key.isEnabled).length

  return (
    <Section
      title="Client keys"
      description="Each one is a DSN of its own. Give every place that sends its own key, and you can cut one off without the others."
    >
      <Panel isFlush>
        {sortKeys(project.keys).map((key) => (
          <ProjectKeyRow
            key={key.id}
            projectId={project.id}
            projectKey={key}
            isLastEnabled={key.isEnabled && enabled === 1}
            actions={actions}
          />
        ))}
        <div className="px-4 py-3">
          <KeyLabelForm
            key={added}
            name="Name of the new key"
            placeholder="Where it is used"
            submitLabel="Add key"
            isPending={actions.isPending}
            onSubmit={(label) =>
              actions.run({ kind: 'add', label }, () => setAdded((count) => count + 1))
            }
          />
        </div>
      </Panel>
    </Section>
  )
}
