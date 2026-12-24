import { DISCORD_CONTENT_MAX, NOTICE_TITLE_MAX, SLACK_TEXT_MAX } from './constants'
import type { Notice } from './types'

const SLACK_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' }
/** Everything Discord could read as formatting, a mention or a link with someone else's label. */
const DISCORD_MARKS = /[\\*_~`|>#[\]()<@:-]/

const escapeSlack = (char: string) => SLACK_ENTITIES[char] ?? char
const escapeDiscord = (char: string) => (DISCORD_MARKS.test(char) ? `\\${char}` : char)

/** Escapes character by character, so a cut never lands inside an escape or half an emoji. */
function fit(text: string, max: number, escape: (char: string) => string): string {
  const escaped = Array.from(text, escape)
  if (escaped.reduce((length, piece) => length + piece.length, 0) <= max) return escaped.join('')
  let kept = ''
  for (const piece of escaped) {
    if (kept.length + piece.length >= max) break
    kept += piece
  }
  return `${kept}…`
}

/** Bold title, text, link; the text gives way so the link always survives. */
function message(
  { title, text }: Notice,
  link: string,
  bold: string,
  max: number,
  escape: (char: string) => string,
): string {
  const head = `${bold}${fit(title.replace(/\s+/g, ' '), NOTICE_TITLE_MAX, escape)}${bold}`
  const tail = link && `\n${link}`
  const body = text && `\n${fit(text, max - head.length - tail.length - 1, escape)}`
  return head + body + tail
}

/**
 * Slack and Discord each want their own envelope; anything else gets the notice as JSON. The words
 * may be an error's own, which anyone holding a browser DSN can write: they must stay words.
 */
export function payloadFor(kind: string, notice: Notice): Record<string, unknown> {
  const url = notice.url ?? ''
  if (kind === 'slack') {
    const link = Array.from(url, escapeSlack).join('')
    return {
      text: message(notice, link, '*', SLACK_TEXT_MAX, escapeSlack),
      unfurl_links: false,
      unfurl_media: false,
    }
  }
  if (kind === 'discord') {
    return {
      content: message(notice, url, '**', DISCORD_CONTENT_MAX, escapeDiscord),
      allowed_mentions: { parse: [] },
    }
  }
  return { source: 'codewhiskers', ...notice }
}
