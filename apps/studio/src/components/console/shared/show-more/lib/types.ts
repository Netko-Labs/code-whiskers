export type ShowMoreProps = {
  count: number
  /** What they are to the ones shown, as in "Show 12 earlier". */
  what: 'earlier' | 'later' | 'more' | 'more frames'
  onShow: () => void
  className?: string
}
