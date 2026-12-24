import { CopyButton } from '../shared/settings-ui'
import type { CommandLineProps } from './lib'

export function CommandLine({ label, command }: CommandLineProps) {
  return (
    <div className="flex flex-col gap-1.5 border-rule-soft border-b py-3 last:border-b-0">
      <span className="font-medium text-ui">{label}</span>
      <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-subtle py-1 pr-1 pl-3">
        <code className="wrap-anywhere min-w-0 flex-1 py-1 font-mono text-2xs [font-variant-ligatures:none]">
          {command}
        </code>
        <CopyButton value={command} label="Command" />
      </div>
    </div>
  )
}
