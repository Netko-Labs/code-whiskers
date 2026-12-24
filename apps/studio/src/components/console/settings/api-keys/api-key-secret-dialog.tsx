import { Button } from '@code-whiskers/ui/components/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@code-whiskers/ui/components/dialog'
import { CodeBlock } from '../../shared/project-setup'
import { type ApiKeySecretDialogProps, mcpCommand } from './lib'

/** The only time the key exists outside a hash, so a stray click beside it must not close it. */
export function ApiKeySecretDialog({ dialogs }: ApiKeySecretDialogProps) {
  const { subject: secret, isOpen, close } = dialogs.secret
  return (
    <Dialog open={isOpen} disablePointerDismissal onOpenChange={(next) => !next && close()}>
      <DialogContent
        className="sm:max-w-lg"
        showCloseButton={false}
        finalFocus={() => dialogs.addButton.current ?? true}
      >
        <DialogHeader>
          <DialogTitle>Copy the key now</DialogTitle>
          <DialogDescription>
            It won’t be shown again: only a hash is kept. Lose it and you create another.
          </DialogDescription>
        </DialogHeader>
        {secret && (
          <div className="flex min-w-0 flex-col gap-3">
            <CodeBlock snippet={{ label: secret.name, code: secret.key }} />
            {secret.scope === 'loop' && (
              <CodeBlock
                snippet={{
                  label: 'Or connect Claude Code with it in one line',
                  code: mcpCommand(window.location.origin, secret.key),
                }}
              />
            )}
          </div>
        )}
        <DialogFooter>
          <DialogClose render={<Button size="sm" />}>I copied it</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
