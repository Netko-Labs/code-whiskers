import { asCode } from '../../shared/words'
import { MAX_CHECKED } from './constants'

/** Why nobody could tell, as the end of a sentence. */
export const OVER_LIMIT = `at most ${MAX_CHECKED} blockers are checked at a time, and it was not this one's turn`
export const NOT_REVIEWED = 'this file is not reviewed'
export const NOT_LISTED = 'GitHub did not say what was answered in the conversations'
export const NOT_RULED_ON = 'the model gave no answer about it'
export const UNPROVEN = 'the model called it settled, but quoted no line of the code that shows it'
export const CONTRADICTED = 'the model gave two answers about it that do not agree'

export const REASON_LOST = 'The worker that checked it stopped before it could say what shows it.'
export const NO_REASON = 'The check found nothing in the code that settles it.'
export const FOUND_AGAIN = 'This review found it again.'
export const OPENED_AGAIN =
  'The code has not changed since somebody opened this conversation again.'
export const FOR_A_PERSON =
  'A person has to settle this: the check sees no problem, but somebody opened the conversation again after it was closed.'

export const leftReason = (file: string): string =>
  `This pull request no longer changes ${asCode(file)}.`
export const deletedReason = (file: string): string => `This pull request deletes ${asCode(file)}.`
