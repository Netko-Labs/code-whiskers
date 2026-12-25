import { copyText } from '@/shared/clipboard'
import { flashFailure } from '../flash'
import { CLIPBOARD_REFUSED } from './constants'

/** That it worked shows on what was pressed; only a refusal is worth a toast. */
export async function copyOrSay(text: string): Promise<boolean> {
  const isCopied = await copyText(text)
  if (!isCopied) flashFailure(CLIPBOARD_REFUSED)
  return isCopied
}
