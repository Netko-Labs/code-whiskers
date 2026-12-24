import { cn } from '@code-whiskers/ui/lib/utils'
import { useState } from 'react'
import { AVATAR_LETTERS, AVATAR_SIZE, type PersonAvatarProps } from './lib'

/** GitHub's avatar when studio has one and it loads, initials when not. */
export function PersonAvatar({
  name,
  image,
  isSelf = false,
  size = 'md',
  className,
}: PersonAvatarProps) {
  const [unloadable, setUnloadable] = useState<string | null>(null)
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part: string) => part[0])
    .slice(0, AVATAR_LETTERS[size])
    .join('')
    .toUpperCase()
  // A picture in the server's HTML can fail before React is there to hear of it.
  const noteEarlyFailure = (picture: HTMLImageElement | null) => {
    if (image && picture?.complete && picture.naturalWidth === 0) setUnloadable(image)
  }
  return image && image !== unloadable ? (
    <img
      ref={noteEarlyFailure}
      src={image}
      alt=""
      onError={() => setUnloadable(image)}
      className={cn(
        'shrink-0 rounded-full border border-border object-cover',
        AVATAR_SIZE[size],
        className,
      )}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-semibold leading-none',
        isSelf ? 'bg-foreground text-primary-foreground' : 'bg-muted text-foreground',
        AVATAR_SIZE[size],
        className,
      )}
    >
      {initials}
    </span>
  )
}
