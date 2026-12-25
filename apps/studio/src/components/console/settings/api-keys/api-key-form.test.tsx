import { expect, test } from 'bun:test'
import { Dialog } from '@code-whiskers/ui/components/dialog'
import { proseOf, renderPage } from '@/shared/render-page'
import { ApiKeyForm } from './api-key-form'

test('an agent key says that it merges, and only where the repository lets agents', async () => {
  const html = await renderPage(
    <Dialog>
      <ApiKeyForm onCreated={() => undefined} />
    </Dialog>,
  )
  expect(proseOf(html)).toContain('and merges in repositories that let agents merge')
  expect(html).toMatch(/<a[^>]*href="\/console\/repositories"[^>]*>repositories that let agents/)
})
