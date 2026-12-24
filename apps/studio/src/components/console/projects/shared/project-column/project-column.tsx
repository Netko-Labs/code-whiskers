import { Page } from '@/components/shared/page'
import type { ProjectColumnProps } from './types'

/** One settings-width column, header and body on the same left edge. */
export function ProjectColumn({ children }: ProjectColumnProps) {
  return (
    <Page>
      <div className="mx-auto flex w-full max-w-[760px] flex-col pb-10">{children}</div>
    </Page>
  )
}
