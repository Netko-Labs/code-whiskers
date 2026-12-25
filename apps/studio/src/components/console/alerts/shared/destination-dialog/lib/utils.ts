import type { Integration, IntegrationKind, IntegrationPatch } from '@/integrations/studio-api'
import type { DestinationFields, DestinationProblems } from './types'
import { DISCORD_HOST, SLACK_HOST } from './values'

const parsed = (url: string) => (URL.canParse(url.trim()) ? new URL(url.trim()) : null)

/** Slack and Discord want their own message format, and their addresses say which. */
export function kindOf(url: string): IntegrationKind | null {
  const address = parsed(url)
  if (!address) return null
  if (SLACK_HOST.test(address.hostname)) return 'slack'
  return DISCORD_HOST.test(address.hostname) ? 'discord' : 'webhook'
}

function addressProblem(url: string, isKept: boolean): string | null {
  if (!url.trim()) return isKept ? null : 'Paste the webhook URL.'
  const address = parsed(url)
  if (!address) return 'That is not a URL. It starts with https://.'
  return address.protocol === 'https:' ? null : 'It has to start with https://.'
}

/** What is missing, in the field it is missing from. A blank address keeps the one studio holds. */
export function problemsOf(
  { name, url }: Pick<DestinationFields, 'name' | 'url'>,
  isAddressKept: boolean,
): DestinationProblems {
  const problem = addressProblem(url, isAddressKept)
  return {
    ...(!name.trim() && { name: 'Give it a name rules can show, like #ops.' }),
    ...(problem && { url: problem }),
  }
}

/** What a blank address means while editing. */
export const keepHint = ({
  isReadable,
  urlHost,
}: Pick<Integration, 'isReadable' | 'urlHost'>): string =>
  isReadable === false
    ? `The stored one, on ${urlHost}, can no longer be read: paste it again.`
    : `Leave it empty to keep ${urlHost}.`

/** Only what changed; null when nothing did. */
export function patchOf(
  destination: Integration,
  fields: Pick<DestinationFields, 'name' | 'url'>,
  kind: IntegrationKind,
): IntegrationPatch | null {
  const name = fields.name.trim()
  const url = fields.url.trim()
  const patch = {
    ...(name !== destination.name && { name }),
    ...(kind !== destination.kind && { kind }),
    ...(url && { url }),
  }
  return Object.keys(patch).length > 0 ? patch : null
}
