import { create } from 'zustand'
import type { OutageStore } from '../types'

export const useOutageStore = create<OutageStore>((set) => ({
  outage: null,
  setOutage: (outage) => set({ outage }),
}))
