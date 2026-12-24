import { Page } from '@/components/shared/page'
import type { SettingsLayoutProps } from './lib'
import { SettingsNav } from './settings-nav'

/**
 * Every settings tab shares the rail; only the right side changes between them. Its scroll padding
 * is the tallest `SaveBar`: the browser then keeps the field being typed in above the bar.
 */
export function SettingsLayout({ children }: SettingsLayoutProps) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col md:flex-row">
      <SettingsNav />
      <Page className="scroll-pb-28">
        <div tabIndex={-1} className="outline-none">
          {children}
        </div>
      </Page>
    </div>
  )
}
