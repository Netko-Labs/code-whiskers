import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@code-whiskers/ui/components/sheet'
import { placeWords, type RepositorySheetProps } from './lib'
import { SheetSettings } from './sheet-settings'

/** What a narrow row has no room for, from the bottom edge. */
export function RepositorySheet({ entry, isOpen, close, onChange }: RepositorySheetProps) {
  return (
    <Sheet open={isOpen && !!entry} onOpenChange={(isStaying) => !isStaying && close()}>
      <SheetContent
        side="bottom"
        className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-xl px-4 pt-4 pb-[calc(12px+env(safe-area-inset-bottom))]"
      >
        {entry && (
          <>
            <SheetTitle className="m-0 pr-10 text-title">{entry.repository.name}</SheetTitle>
            <SheetDescription className="m-0 pb-1 text-2xs">
              {placeWords(entry.repository)}
            </SheetDescription>
            <SheetSettings entry={entry} onChange={onChange} />
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
