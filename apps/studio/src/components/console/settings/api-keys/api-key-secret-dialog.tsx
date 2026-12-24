import { Button } from '@code-whiskers/ui/components/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@code-whiskers/ui/components/dialog'
import { CopyButton } from '../shared/settings-ui'
import { type ApiKeySecretDialogProps, mcpCommand } from './lib'

const CODE_ROW =
  'flex items-center gap-1 rounded-lg border border-border bg-surface-subtle py-1 pr-1 pl-3'

/** The only time the key exists outside a hash, so a stray click beside it must not close it. */
export function ApiKeySecretDialog({ secret, onClose }: ApiKeySecretDialogProps) {
  const command = secret?.scope === 'loop' ? mcpCommand(window.location.origin, secret.key) : null

  return (
    <Dialog
      open={secret !== null}
      disablePointerDismissal
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Copy “{secret?.name}” now</DialogTitle>
          <DialogDescription>
            It won’t be shown again: only a hash is kept. Lose it and you create another.
          </DialogDescription>
        </DialogHeader>
        <div className={CODE_ROW}>
          <code className="min-w-0 flex-1 select-all break-all font-mono text-xs">
            {secret?.key}
          </code>
          {secret && <CopyButton value={secret.key} label="Key" />}
        </div>
        {command && (
          <div className="flex flex-col gap-1.5">
            <span className="text-2xs text-muted-foreground">
              Or connect Claude Code with it in one line
            </span>
            <div className={CODE_ROW}>
              <code className="min-w-0 flex-1 select-all break-all font-mono text-2xs">
                {command}
              </code>
              <CopyButton value={command} label="Command" />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button size="sm" onClick={onClose}>
            I copied it
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
