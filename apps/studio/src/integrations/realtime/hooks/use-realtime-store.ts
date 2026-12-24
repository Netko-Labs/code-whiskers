import { create } from 'zustand'
import type { RealtimeStore } from '../lib'

/** How the one console socket is doing, for whatever on screen claims to be live. */
export const useRealtimeStore = create<RealtimeStore>((set) => ({
  state: 'connecting',
  setState: (state) => set({ state }),
}))
