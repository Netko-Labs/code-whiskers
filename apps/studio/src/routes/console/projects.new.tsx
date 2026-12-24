import { createFileRoute, redirect } from '@tanstack/react-router'
import { NewProjectPage, parseNewProjectSearch } from '@/components/console'

export const Route = createFileRoute('/console/projects/new')({
  validateSearch: parseNewProjectSearch,
  beforeLoad: ({ search: { project, platform } }) => {
    if (!project) return
    throw redirect({
      to: '/console/projects/$projectId/setup',
      params: { projectId: project },
      search: { platform },
      replace: true,
    })
  },
  component: NewProjectPage,
})
