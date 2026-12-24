import { SettingsSection } from '../shared/settings-ui'
import { CommandLine } from './command-line'
import { curlExample, mcpCommand, useOrigin } from './lib'

/** What to paste to use a key, with this instance's own address in it. */
export function ApiKeyExamples() {
  const origin = useOrigin()

  return (
    <SettingsSection title="Using a key">
      <CommandLine label="From a script" command={curlExample(origin)} />
      <CommandLine label="From Claude Code" command={mcpCommand(origin, 'cw_…')} />
    </SettingsSection>
  )
}
