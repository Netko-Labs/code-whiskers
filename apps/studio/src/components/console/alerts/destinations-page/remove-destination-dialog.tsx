import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@code-whiskers/ui/components/alert-dialog'
import { cn } from '@code-whiskers/ui/lib/utils'
import { countOf } from '@/components/shared/stats'
import { type AftermathGroupProps, type RemoveDestinationDialogProps, shortened } from './lib'

function AftermathGroup({ label, names, isWarning = false }: AftermathGroupProps) {
  if (names.length === 0) return null
  const { shown, more } = shortened(names)
  return (
    <div className="flex flex-col gap-0.5">
      <dt
        className={cn(
          'text-2xs',
          isWarning ? 'text-severity-warning-ink' : 'text-muted-foreground',
        )}
      >
        {label}
      </dt>
      {shown.map((name, index) => (
        <dd key={index} className="m-0 text-pretty text-foreground text-ui">
          {name}
        </dd>
      ))}
      {more > 0 && <dd className="m-0 text-muted-foreground text-ui">and {more} more</dd>}
    </div>
  )
}

/** Says which rules lose it before anything is gone: a rule left with nobody stays silent. */
export function RemoveDestinationDialog({
  destination,
  aftermath,
  isOpen,
  onOpenChange,
  onRemove,
}: RemoveDestinationDialogProps) {
  const total = aftermath && aftermath.silenced.length + aftermath.others.length
  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader className="place-items-start text-left">
          <AlertDialogTitle>Remove {destination.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            {total === undefined
              ? 'Rules that tell it stop doing so.'
              : total === 0
                ? 'No rule tells it.'
                : `${countOf(total, 'rule')} ${total === 1 ? 'stops' : 'stop'} telling it.`}{' '}
            Its webhook URL cannot be read back, so adding it again means pasting it again.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {aftermath && total !== 0 && (
          <dl className="focus-ring m-0 flex max-h-[45dvh] flex-col gap-3 overflow-y-auto overscroll-contain rounded-xs">
            <AftermathGroup label="Left with nobody to tell" names={aftermath.silenced} isWarning />
            <AftermathGroup label="Still tell someone else" names={aftermath.others} />
          </dl>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">Keep it</AlertDialogCancel>
          <AlertDialogCancel size="sm" variant="destructive" onClick={onRemove}>
            Remove destination
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
