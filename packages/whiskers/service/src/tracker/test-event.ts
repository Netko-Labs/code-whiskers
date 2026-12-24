import {
  type SentryEvent,
  TEST_EVENT_FINGERPRINT,
  TEST_EVENT_TAG,
  TEST_EVENT_TITLE,
} from '@code-whiskers/whiskers-domain'

/**
 * What "Send test event" ingests: a plain message, so its title is exactly the sentence, and one
 * fingerprint, so every test lands on the same issue. It names no release: that would register one.
 */
export function testEventOf(now: Date, eventId: string = crypto.randomUUID().replaceAll('-', '')) {
  return {
    event_id: eventId,
    timestamp: now.getTime() / 1000,
    platform: 'other',
    level: 'error',
    message: TEST_EVENT_TITLE,
    environment: TEST_EVENT_TAG,
    fingerprint: [TEST_EVENT_FINGERPRINT],
    tags: { 'codewhiskers.test_event': 'true' },
    sdk: { name: 'codewhiskers.test-event', version: '1' },
  } satisfies SentryEvent
}

/** Made by the console: it proves that events are stored, and says nothing about the app. */
export const isTestEvent = ({ fingerprint }: Pick<SentryEvent, 'fingerprint'>): boolean =>
  fingerprint?.[0] === TEST_EVENT_FINGERPRINT
