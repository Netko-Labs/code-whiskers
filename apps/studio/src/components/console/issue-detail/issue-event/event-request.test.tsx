import { expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import type { WhiskersEventRequest } from '@/integrations/whiskers'
import { EventRequest } from './event-request'

test('a request is copied as its method and its address, not as one word', () => {
  const request = { method: 'POST', url: 'https://shop.acme.dev/v1/checkout' }
  const html = renderToStaticMarkup(<EventRequest request={request as WhiskersEventRequest} />)
  expect(html.replace(/<[^>]*>/g, '')).toContain('POST https://shop.acme.dev/v1/checkout')
})
