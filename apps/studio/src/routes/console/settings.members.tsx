import { createFileRoute } from '@tanstack/react-router'
import { SettingsMembers } from '@/components/console'

export const Route = createFileRoute('/console/settings/members')({
  head: () => ({ meta: [{ title: 'Members · CodeWhiskers' }] }),
  component: SettingsMembers,
})
