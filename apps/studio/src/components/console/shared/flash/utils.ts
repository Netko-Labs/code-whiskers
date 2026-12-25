import { useConsoleStore } from '../../use-console-store'

/** Says what happened, with Undo when there is a way back. */
export const flash = (message: string, onUndo?: () => void): void =>
  useConsoleStore.getState().flash(message, onUndo)

/** Says what did not happen, and why. */
export const flashFailure = (message: string): void =>
  useConsoleStore.getState().flashFailure(message)
