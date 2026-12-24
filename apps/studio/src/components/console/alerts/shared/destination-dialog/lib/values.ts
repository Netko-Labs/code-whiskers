import type { DestinationDialogState, DestinationKindOption } from './types'

export const DESTINATION_KINDS: DestinationKindOption[] = [
  {
    value: 'slack',
    label: 'Slack',
    placeholder: 'https://hooks.slack.com/services/…',
    hint: 'In Slack: your app → Incoming Webhooks → Add new webhook.',
  },
  {
    value: 'discord',
    label: 'Discord',
    placeholder: 'https://discord.com/api/webhooks/…',
    hint: 'In Discord: channel settings → Integrations → Webhooks.',
  },
  {
    value: 'webhook',
    label: 'Webhook',
    placeholder: 'https://example.com/hooks/alerts',
    hint: 'Any public HTTPS address. It gets title, text and url as JSON.',
  },
]

export const SLACK_HOST = /^hooks\.slack(-gov)?\.com$/
export const DISCORD_HOST = /^((ptb|canary)\.)?discord(app)?\.com$/

export const NAME_MAX = 80

export const NEW_DESTINATION: DestinationDialogState = { isOpen: true, destination: null }
export const DIALOG_CLOSED: DestinationDialogState = { isOpen: false, destination: null }
