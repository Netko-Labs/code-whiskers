export type ListRestProps = {
  shown: number
  total: number
  /** There are more than `total`; it is as far as the count goes. */
  isTotalCapped?: boolean
  /** Plural, as it reads after a number: `releases`. */
  noun: string
  hasMore: boolean
  isLoading: boolean
  isError?: boolean
  onMore: () => void
  className?: string
}
