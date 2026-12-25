export type NothingReviewedProps = {
  title: string
  /** What cannot exist before GitHub is connected. */
  subject: string
  /** While no repository has reviews on. */
  setup: string
  /** Once some do, and the page only waits for a pull request. */
  waiting: string
}
