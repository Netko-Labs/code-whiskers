import { Button } from '@code-whiskers/ui/components/button'
import { cn } from '@code-whiskers/ui/lib/utils'
import { useState } from 'react'
import { ConfirmDialog } from '../../shared/confirm-dialog'
import { useCopy } from '../../shared/copy-text'
import { consoleOrigin, dsnFor } from '../../shared/project-setup'
import { KeyLabelForm } from './key-label-form'
import { type KeyMode, keyDeletionWords, lastUsedWords, type ProjectKeyProps } from './lib'
import { ProjectKeyMenu } from './project-key-menu'

export function ProjectKeyRow({ projectId, projectKey, isLastEnabled, actions }: ProjectKeyProps) {
  const [mode, setMode] = useState<KeyMode>('read')
  const { isCopied, copy } = useCopy(dsnFor(consoleOrigin(), projectId, projectKey.publicKey))
  const { label, isEnabled } = projectKey
  const close = () => setMode('read')
  const endRename = () => setMode('back')

  return (
    <div className="flex min-h-14 items-center gap-3 border-rule-soft border-b px-4 py-2.5 last:border-b-0">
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
              <span className="font-mono">{projectKey.publicKey.slice(0, 8)}</span>
            </span>
          </div>
          {isEnabled && (
            <Button
              size="xs"
              variant="ghost"
              aria-label={`${isCopied ? 'Copied' : 'Copy DSN'}: ${label}`}
              className="text-muted-foreground"
              onClick={copy}
            >
              {isCopied ? 'Copied' : 'Copy DSN'}
            </Button>
          )}
          <ProjectKeyMenu
            projectKey={projectKey}
            isLastEnabled={isLastEnabled}
            hasFocus={mode === 'back'}
            onRename={() => setMode('rename')}
            onToggle={() => actions.run({ kind: 'enable', key: projectKey, isEnabled: !isEnabled })}
            onDelete={() => setMode('delete')}
          />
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
    </div>
  )
}
