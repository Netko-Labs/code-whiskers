import { SettingsRows, SettingsSection } from '../../shared/settings-ui'
import { KeyLabelForm } from './key-label-form'
import { type ProjectSectionProps, sortKeys, useKeyActions } from './lib'
import { ProjectKeyRow } from './project-key-row'

export function ProjectKeys({ project }: ProjectSectionProps) {
  const actions = useKeyActions(project)
  const enabled = project.keys.filter((key) => key.isEnabled).length

  return (
    <SettingsSection
      title="Client keys"
      description="Each one is a DSN of its own. Give every place that sends its own key, and you can cut one off without the others."
    >
      <SettingsRows label="Client keys">
        {sortKeys(project.keys).map((key) => (
          <ProjectKeyRow
            key={key.id}
            projectId={project.id}
            projectKey={key}
            isLastEnabled={key.isEnabled && enabled === 1}
            actions={actions}
          />
        ))}
      </SettingsRows>
      <div className="border-rule-soft border-t py-3">
        <KeyLabelForm
          name="Name of the new key"
          placeholder="Where it is used"
          submitLabel="Add key"
          isPending={actions.isPending}
          onSubmit={(label, clear) => actions.run({ kind: 'add', label }, clear)}
        />
      </div>
    </SettingsSection>
  )
}
