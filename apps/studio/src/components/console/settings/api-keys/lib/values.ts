import type { ApiKeyScope } from './types'

export const SCOPE_LABEL: Record<ApiKeyScope, string> = {
  read: 'Read-only',
  loop: 'Review loop and merge',
}
