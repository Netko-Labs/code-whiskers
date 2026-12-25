import { Shortcut } from '@/components/shared/kbd'

export function PaletteKeys() {
  return (
    <div className="flex items-center gap-4 border-border border-t px-4 py-2 text-2xs text-muted-foreground pointer-coarse:hidden">
      <span className="flex items-center gap-1.5">
        <Shortcut keys={['up']} />
        <Shortcut keys={['down']} />
        Move
      </span>
      <span className="flex items-center gap-1.5">
        <Shortcut keys={['enter']} />
        Open
      </span>
      <span className="ml-auto flex items-center gap-1.5">
        <Shortcut keys={['escape']} />
        Close
      </span>
    </div>
  )
}
