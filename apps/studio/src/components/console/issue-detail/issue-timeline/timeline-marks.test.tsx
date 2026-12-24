import { describe, expect, test } from 'bun:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { issueTimelineOf } from '../lib'
import { detailWith, issueWith } from '../lib/utils/test-fixtures'
import { TimelineMarks } from './timeline-marks'

describe('TimelineMarks', () => {
  const seen = new Date(Date.UTC(2026, 11, 22, 13))
  const nameOf = (resolvedAt: Date | null) => {
    const detail = detailWith({
      issue: issueWith({ resolvedAt }),
      releases: [{ name: 'shop@2', count: 2, firstSeen: seen }],
    })
    const { buckets } = issueTimelineOf(detail, '14d')
    const html = renderToStaticMarkup(<TimelineMarks buckets={buckets} />)
    return /style="([^"]*)"[^>]*>shop@2</.exec(html)?.[1]
  }

  test('a name starts beside every mark in its column, so it covers none of them', () => {
    expect(nameOf(null)).toContain('calc(50% + 7px)')
    expect(nameOf(seen)).toContain('calc(50% + 14px)')
  })
})
