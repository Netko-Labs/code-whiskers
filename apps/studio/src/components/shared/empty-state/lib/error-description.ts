import { createContext } from 'react'
import { ERROR_DESCRIPTION } from './values'

/** Why things do not load right now. The frame around the pages knows more than any one of them. */
export const ErrorDescription = createContext(ERROR_DESCRIPTION)
