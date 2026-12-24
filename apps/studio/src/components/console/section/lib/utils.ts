import { setWhiskersProjectRepository, type WhiskersProject } from '@/integrations/whiskers'
import type {
  SectionCell,
  SectionFieldOption,
  SectionForm,
  SectionTextCell,
} from '../../shared/console-model'

export function textCell(
  value: string,
  extra: Partial<Omit<SectionTextCell, 'kind' | 'text'>> = {},
): SectionCell {
  return { kind: 'text', text: value, ...extra }
}

const NO_REPOSITORY = ''

export function linkRepositoryForm(
  project: WhiskersProject,
  options: SectionFieldOption[],
  onSaved: (repository: string | null) => Promise<void>,
): SectionForm {
  return {
    title: `Link ${project.name} to a repository`,
    description:
      'Its errors, logs and traces then show up under that repository, next to its reviews.',
    submitLabel: 'Save',
    fields: [
      {
        name: 'repository',
        label: 'Repository',
        kind: 'select',
        options,
        defaultValue: project.repository ?? NO_REPOSITORY,
      },
    ],
    onSubmit: async (values) => {
      const repository = values.repository || null
      await setWhiskersProjectRepository(project.id, repository)
      await onSaved(repository)
      return undefined
    },
  }
}
