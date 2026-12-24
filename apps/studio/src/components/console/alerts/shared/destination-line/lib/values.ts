import type { IntegrationKind } from '@/integrations/studio-api'

export const KIND_LABEL: Record<IntegrationKind, string> = {
  slack: 'Slack',
  discord: 'Discord',
  webhook: 'Webhook',
}

export const KIND_HOST: Partial<Record<IntegrationKind, string>> = {
  slack: 'hooks.slack.com',
  discord: 'discord.com',
}
