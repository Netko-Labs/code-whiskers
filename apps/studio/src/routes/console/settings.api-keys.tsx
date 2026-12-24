import { createFileRoute } from '@tanstack/react-router'
import { SettingsApiKeys } from '@/components/console'

export const Route = createFileRoute('/console/settings/api-keys')({
  head: () => ({ meta: [{ title: 'API keys · CodeWhiskers' }] }),
  component: SettingsApiKeys,
})
