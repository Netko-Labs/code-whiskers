import type { ConsoleScope } from '../console-scope'

export type NoProjectInScopeProps = {
  scope: ConsoleScope
  /** What a project would bring to this page, as a sentence. */
  reason?: string
}
