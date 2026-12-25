import { createContext } from 'react'
import type { ErrorReason } from './types'
import { NO_ANSWER } from './values'

/** Why things do not load right now. The frame around the pages knows more than any one of them. */
export const ErrorDescription = createContext<ErrorReason>({
  text: NO_ANSWER,
  canRetry: true,
  isRetrying: false,
})
