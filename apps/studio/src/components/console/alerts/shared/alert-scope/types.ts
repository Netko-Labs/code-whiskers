import type { ConsoleScope } from '../../../shared/console-scope'

export type AlertScope = {
  scope: ConsoleScope
  /**
   * A rule names projects, and whose they are is the worker's to say: `resolving` until it did,
   * `failed` when it could not. An organization is named by the rule itself.
   */
  reach: 'resolving' | 'failed' | 'ready'
}
