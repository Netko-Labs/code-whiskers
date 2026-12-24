import type { ReleaseNoteProps } from './lib'

/** One quiet line where commits or deploys would be, saying why they are not. */
export function ReleaseNote({ children }: ReleaseNoteProps) {
  return <p className="m-0 text-[12px] text-muted-foreground">{children}</p>
}
