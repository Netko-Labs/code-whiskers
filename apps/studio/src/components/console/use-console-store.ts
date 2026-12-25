import { create } from 'zustand'
import type { ConsoleStore } from './lib'
import {
  NAV_COLLAPSED_STORAGE_KEY,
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
  restoreRead: () => set({ readNews: new Set(keptReadNews()) }),

  setDraft: (itemId, draft) => set((state) => ({ drafts: { ...state.drafts, [itemId]: draft } })),
  setPaletteOpen: (isPaletteOpen) => set({ isPaletteOpen, isShortcutsOpen: false }),
  setShortcutsOpen: (isShortcutsOpen) => set({ isShortcutsOpen, isPaletteOpen: false }),
  setActionsSlot: (actionsSlot) => set({ actionsSlot }),
  setMetaSlot: (metaSlot) => set({ metaSlot }),

  flash: (message, onUndo) => set({ toast: { message, onUndo } }),
  flashFailure: (message) => set({ toast: { message, isFailure: true } }),
  clearToast: () => set({ toast: null }),
}))
