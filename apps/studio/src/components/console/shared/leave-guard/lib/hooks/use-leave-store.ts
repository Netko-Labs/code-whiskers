import { create } from 'zustand'
import type { LeaveStore } from '../types'

/** Several forms of a page can be unsaved at once: the one that was first asks for all of them. */
export const useLeaveStore = create<LeaveStore>()((set, get) => ({
  unsaved: [],
  add: (id) => {
    set(({ unsaved }) => ({ unsaved: [...unsaved, id] }))
    return () => set(({ unsaved }) => ({ unsaved: unsaved.filter((other) => other !== id) }))
  },
  isAsking: (id) => get().unsaved[0] === id,
}))
