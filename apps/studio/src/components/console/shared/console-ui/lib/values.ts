import type { AvatarSize } from './types'

export const MERGE_HINT = 'Whiskers never merges on its own: an agent may, where you allow it'

export const AVATAR_SIZE: Record<AvatarSize, string> = {
  xs: 'size-4 text-[9px]',
  sm: 'size-5 text-[8px]',
  md: 'size-6 text-[9px]',
  lg: 'size-8 text-2xs',
  xl: 'size-14 text-title',
}

/** Two letters are not legible in 16px. */
export const AVATAR_LETTERS: Record<AvatarSize, number> = { xs: 1, sm: 2, md: 2, lg: 2, xl: 2 }
