import { PageBody } from '@/components/shared/page'
import type { SettingsPageProps } from './lib'

/** A settings tab. The top bar already names it, so it starts with what matters. */
export function SettingsPage({ children }: SettingsPageProps) {
  return (
    <PageBody width="narrow" className="animate-enter-up gap-12 pt-6 pb-16 md:pt-8">
      {children}
    </PageBody>
  )
}
