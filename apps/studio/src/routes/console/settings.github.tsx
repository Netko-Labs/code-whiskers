import { createFileRoute } from '@tanstack/react-router'
import { SettingsGithub } from '@/components/console'

export const Route = createFileRoute('/console/settings/github')({
  head: () => ({ meta: [{ title: 'GitHub · CodeWhiskers' }] }),
  component: SettingsGithub,
})
