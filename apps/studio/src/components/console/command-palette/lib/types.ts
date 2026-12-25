import type { Icon } from '@tabler/icons-react'
import type { RingSpec } from '../../shared/ring-state'

export type PaletteGroup = 'Issues' | 'Pull requests' | 'Go to' | 'Projects' | 'Actions'

export type PaletteTarget =
  | { to: string; params?: Record<string, string> }
  /** A page outside the console, which opens beside it. */
  | { href: string }
  | { act: () => void }

/** A page or an action has its icon, an issue or a pull request the ring of its state. */
export type PaletteMark = { icon: Icon; ring?: undefined } | { icon?: undefined; ring: RingSpec }

export type PaletteCommand = PaletteMark & {
  /** Unique and stable; cmdk keys selection by it. */
  id: string
  group: PaletteGroup
  label: string
  hint?: string
  keywords?: string[]
  shortcut?: string[]
  target: PaletteTarget
}

export type PaletteSection = {
  group: PaletteGroup
  commands: PaletteCommand[]
}

export type PaletteSearch = {
  commands: PaletteCommand[]
  isSearching: boolean
  /** What did not answer, by name. */
  failed: string[]
}

export type Palette = {
  isOpen: boolean
  query: string
  setQuery: (query: string) => void
  sections: PaletteSection[]
  isSearching: boolean
  /** What was left out of the search, and why; null when it was all searched. */
  trouble: string | null
  open: (command: PaletteCommand) => void
}

export type PaletteRowProps = {
  command: PaletteCommand
  onOpen: (command: PaletteCommand) => void
}
