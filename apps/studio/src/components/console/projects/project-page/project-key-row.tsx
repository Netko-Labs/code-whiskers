import { cn } from '@code-whiskers/ui/lib/utils'
import { useState } from 'react'
import { ConfirmDialog } from '../../shared/confirm-dialog'
import { CopyButton } from '../../shared/copy-text'
import { consoleOrigin, dsnFor } from '../../shared/project-setup'
import { keyRing } from '../../shared/ring-state'
import { SettingsRow, SettingsRowRing } from '../../shared/settings-ui'
import { KeyLabelForm } from './key-label-form'
import { type KeyMode, keyDeletionWords, lastUsedWords, type ProjectKeyProps } from './lib'
import { ProjectKeyMenu } from './project-key-menu'

export function ProjectKeyRow({ projectId, projectKey, isLastEnabled, actions }: ProjectKeyProps) {
  const [mode, setMode] = useState<KeyMode>('read')
  const { label, isEnabled, publicKey } = projectKey
  const close = () => setMode('read')
  const endRename = () => setMode('back')

  return (
    <SettingsRow>
      <SettingsRowRing ring={keyRing({ ...projectKey, isShut: !isEnabled })} />
      {mode === 'rename' ? (
        <KeyLabelForm
          name={`New name for ${label}`}
          value={label}
          submitLabel="Rename"
          isPending={actions.isPending}
          onSubmit={(next) =>
            actions.run({ kind: 'rename', key: projectKey, label: next }, endRename)
          }
          onCancel={endRename}
        />
      ) : (
        <>
          <div className="flex min-w-0 flex-1 flex-col">
            <span
              className={cn('truncate font-medium text-ui', !isEnabled && 'text-muted-foreground')}
            >
              {label}
            </span>
            <span className="truncate text-2xs text-muted-foreground">
              {!isEnabled && 'Disabled · '}
              {lastUsedWords(projectKey)} ·{' '}
              <span className="font-mono">{publicKey.slice(0, 8)}…</span>
            </span>
          </div>
          <div className="-mr-2 flex shrink-0 items-center gap-1">
            {isEnabled && (
              <CopyButton
                value={dsnFor(consoleOrigin(), projectId, publicKey)}
                what={label}
                label="Copy DSN"
              />
            )}
            <ProjectKeyMenu
              projectKey={projectKey}
              isLastEnabled={isLastEnabled}
              hasFocus={mode === 'back'}
              onRename={() => setMode('rename')}
              onToggle={() =>
                actions.run({ kind: 'enable', key: projectKey, isEnabled: !isEnabled })
              }
              onDelete={() => setMode('delete')}
            />
          </div>
        </>
      )}
      <ConfirmDialog
        isOpen={mode === 'delete'}
        onOpenChange={(isOpen) => !isOpen && close()}
        title={`Delete the key ${label}?`}
        confirmLabel="Delete key"
        isPending={actions.isPending}
        onConfirm={() => actions.run({ kind: 'delete', key: projectKey }, close)}
      >
        {keyDeletionWords(projectKey)}
      </ConfirmDialog>
    </SettingsRow>
  )
}
