import type { ConsolePath, TriageBucket } from '../shared/console-model'

export type ConsoleToast = {
  /** Two in a row can have the same words, and a screen reader says only what is new. */
  id: number
  message: string
  /** Something did not happen: drawn beside the words, and it stays long enough to read why. */
  isFailure?: boolean
  /** Present only when the action can genuinely be reversed; the button is hidden otherwise. */
  onUndo?: () => void
}

export type ConsoleStore = {
  isNavCollapsed: boolean
  /** What the notifications already told this browser. */
  readNews: ReadonlySet<string>
  drafts: Record<string, string>
  isPaletteOpen: boolean
  isShortcutsOpen: boolean
  /** Where `TopbarActions` portals page actions; registered by the top bar on mount. */
  actionsSlot: HTMLElement | null
  /** Where `TopbarMeta` portals the count beside the page's name. */
  metaSlot: HTMLElement | null
  toast: ConsoleToast | null
  setNavCollapsed: (isCollapsed: boolean) => void
  toggleNav: () => void
  markRead: (news: string[]) => void
  restoreRead: () => void
  setDraft: (itemId: string, draft: string) => void
  restoreDrafts: () => void
  setPaletteOpen: (isOpen: boolean) => void
  setShortcutsOpen: (isOpen: boolean) => void
  setActionsSlot: (slot: HTMLElement | null) => void
  setMetaSlot: (slot: HTMLElement | null) => void
  flash: (message: string, onUndo?: () => void) => void
  /** What was not done, and why. */
  flashFailure: (message: string) => void
  clearToast: () => void
}

/** A `g` + key jump; the target is a console route the shortcut sheet also lists. */
export type GoTarget =
  | { key: string; label: string; bucket: TriageBucket }
  | { key: string; label: string; path: ConsolePath }

type ShortcutEntry = {
  keys: string[]
  /** What does the same while single keys are off. */
  otherwise?: string[]
  label: string
  needsSidebar?: boolean
}

export type ShortcutGroup = {
  title: string
  entries: ShortcutEntry[]
}

export type KeysAtHand = {
  /** There is a sidebar to fold. */
  isFoldable: boolean
  hasSingleKeys: boolean
}
