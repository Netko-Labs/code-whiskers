import { Button } from '@code-whiskers/ui/components/button'
import { Section } from '@/components/shared/page'
import { ConfirmDialog } from '../../shared/confirm-dialog'
import { type ProjectSectionProps, projectDeletionWords, useProjectDeletion } from './lib'

export function ProjectDangerZone({ project }: ProjectSectionProps) {
  const deletion = useProjectDeletion(project)

  return (
    <Section title="Delete project" description={projectDeletionWords(project)}>
      <Button
        size="sm"
        variant="destructive"
        className="max-w-full self-start"
        onClick={() => deletion.setAsking(true)}
      >
        <span className="truncate">Delete {project.name}</span>
      </Button>
      <ConfirmDialog
        isOpen={deletion.isAsking}
        onOpenChange={deletion.setAsking}
        title={`Delete the project ${project.name}?`}
        confirmLabel="Delete project"
        typed={project.name}
        isPending={deletion.isPending}
        onConfirm={deletion.remove}
      >
        {projectDeletionWords(project)} This cannot be undone.
      </ConfirmDialog>
    </Section>
  )
}
