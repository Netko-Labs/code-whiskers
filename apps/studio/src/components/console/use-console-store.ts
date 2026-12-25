import { create } from 'zustand'
import type { ConsoleStore, ConsoleToast } from './lib'
import {
  DRAFTS_STORAGE_KEY,
  NAV_COLLAPSED_STORAGE_KEY,
  parseDrafts,
  parseReadNews,
  READ_NEWS_STORAGE_KEY,
  withReadNews,
} from './lib'

function rememberNav(isCollapsed: boolean): void {
  try {
    window.localStorage.setItem(NAV_COLLAPSED_STORAGE_KEY, isCollapsed ? '1' : '0')
  } catch {
    // Private windows can refuse storage; the toggle still works for this visit.
  }
}

function keptReadNews(): string[] {
  try {
    return parseReadNews(window.localStorage.getItem(READ_NEWS_STORAGE_KEY))
  } catch {
    return []
  }
}

/** On top of what is kept now, so two tabs don't undo each other's marks. */
function rememberRead(news: string[]): void {
  try {
    const kept = withReadNews(keptReadNews(), news)
    window.localStorage.setItem(READ_NEWS_STORAGE_KEY, JSON.stringify(kept))
  } catch {
    // As above: the marks still hold for this visit.
  }
}

function keptDrafts(): Record<string, string> {
  try {
    return parseDrafts(window.sessionStorage.getItem(DRAFTS_STORAGE_KEY))
  } catch {
    return {}
  }
}

/** For this tab alone: a reload, or signing in again, must not lose what somebody was writing. */
function rememberDrafts(drafts: Record<string, string>): void {
  try {
    window.sessionStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts))
  } catch {
    // As above: a draft still outlives a look at another page.
  }
}

const idAfter = (toast: ConsoleToast | null): number => (toast?.id ?? 0) + 1

/** UI coordination only — triage decisions, comments and people are server state. */
export const useConsoleStore = create<ConsoleStore>((set, get) => ({
  isNavCollapsed: false,
  readNews: new Set(),
  drafts: {},
  isPaletteOpen: false,
  isShortcutsOpen: false,
  actionsSlot: null,
  metaSlot: null,
  toast: null,

  setNavCollapsed: (isNavCollapsed) => set({ isNavCollapsed }),
  toggleNav: () => {
    const isNavCollapsed = !get().isNavCollapsed
    rememberNav(isNavCollapsed)
    set({ isNavCollapsed })
  },

  markRead: (news) => {
    rememberRead(news)
    set((state) => ({ readNews: new Set([...state.readNews, ...news]) }))
  },
  restoreRead: () =>
    set(({ readNews }) => ({ readNews: new Set([...keptReadNews(), ...readNews]) })),

  setDraft: (itemId, draft) => {
    const drafts = { ...get().drafts, [itemId]: draft }
    rememberDrafts(drafts)
    set({ drafts })
  },
  restoreDrafts: () => set(({ drafts }) => ({ drafts: { ...keptDrafts(), ...drafts } })),
  setPaletteOpen: (isPaletteOpen) => set({ isPaletteOpen, isShortcutsOpen: false }),
  setShortcutsOpen: (isShortcutsOpen) => set({ isShortcutsOpen, isPaletteOpen: false }),
  setActionsSlot: (actionsSlot) => set({ actionsSlot }),
  setMetaSlot: (metaSlot) => set({ metaSlot }),

  flash: (message, onUndo) =>
    set(({ toast }) => ({ toast: { id: idAfter(toast), message, onUndo } })),
  flashFailure: (message) =>
    set(({ toast }) => ({ toast: { id: idAfter(toast), message, isFailure: true } })),
  clearToast: () => set({ toast: null }),
}))
