import { copyText } from '@/shared/clipboard'
import { useConsoleStore } from '../../use-console-store'
import { CLIPBOARD_REFUSED } from './constants'

/** `what` as a sentence starts it: "Line copied". */
export async function copyAndSay(text: string, what: string): Promise<void> {
  const isCopied = await copyText(text)
  useConsoleStore.getState().flash(isCopied ? `${what} copied` : CLIPBOARD_REFUSED)
}
