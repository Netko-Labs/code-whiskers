# CodeWhiskers brand

The masters are the owner's and not public: the design project
[CodeWhiskers](https://claude.ai/design/p/741c426a-5850-4698-bb48-ec9e5407aef6) and the repository
`Netko-Labs/brand-assets`, where `bun run code-whiskers:sync ../code-whiskers` writes the cuts of
the mark into `apps/studio/public/`. What the apps draw is code: `packages/shared/ui/src/brand`,
imported from `@code-whiskers/ui/brand`. How the console uses all of this is in
`docs/design-system.md`.

## Idea

Code review, error tracking and logs for teams who'd rather ship. A senior reviewer who never gets
tired, never gets loud. Three traits: **calm** (no red walls, no sirens, no exclamation marks),
**precise** (file, line, count, time; copy reads like a good commit message), **curious** (the mouse
is the only personality; it sniffs, reads, notices, never lectures).

Three surfaces: **code review** on the pull request, **errors** from production (through the Sentry
SDKs), **logs and traces** (OpenTelemetry). One mouse across all three, and one ensō around them:
the 360° view of what's going on in the code.

## Mark

The ensō mouse: a sumi-e mouse running through a vermilion ensō, the open brush circle. The ensō is
the 360° view; the whiskers are how the mouse senses the code. One drawing in every cut; cuts change
the frame and the scale, never the drawing.

| Cut | Use | In `apps/studio/public/` | In code |
| --- | --- | --- | --- |
| Icon | 64px and up: an app's icon, a picture in a post | `icon.svg`, `icon-dark.svg`, `logo192.png`, `logo512.png` | `<CatMark cut="icon" />` |
| Favicon | below 64px: the browser's tab. The icon without whiskers | `favicon.svg`, `favicon.ico` | `<CatMark cut="favicon" />` |
| Round | a face among faces: the bot's avatar on GitHub and Slack | `avatar.svg` | `<CatMark cut="round" tone="dark" />` inside a circle |

At 24px and below `CatMark` switches to the optical cut the 16px `favicon.ico` layer uses: heavier
ensō and tail, no face, no whiskers. The read at that size is a red ring with a dark mouse across
it. No page of the console draws the mark: where the mouse appears there, it has an expression.

Wordmark is Inter 600, one word, capital C and W: **CodeWhiskers**, in prose as well. Never
all-caps, never a custom letterform, never stacked with a tagline in-app. On the pages outside the
console it stands alone, without the mark. Package scope, repository and the bot's handle stay
kebab-case (`@code-whiskers`): those are identifiers, not the wordmark.

The product is CodeWhiskers; **Whiskers** alone is the worker, who reads the pushes and keeps what
the apps send: "Whiskers reads the next push on its own", "Whiskers is not answering".

## Color

Ink and paper. Chromatic color means severity or data, with one exception: the mark.

The mascot has its own palette, washi, sumi and vermilion, set by `tone` on `CatMark` and
`CatExpression` (`ink`, `paper`, `accent` override any of them, CSS variables included). Vermilion
belongs to the ensō, the nose, the glyphs and a blush; it never colors UI chrome, and it is not
Error red.

| Mascot | Day (`tone="light"`) | Night (`tone="dark"`) |
| --- | --- | --- |
| Paper | `#F3EDE2` washi | `#0E0F14` |
| Ink | `#16161A` sumi | `#ECE7DD` |
| Accent | `#D9442C` vermilion | `#C8402A` |

The brand's greys, for a picture, a slide or a page that is not the console:

| Name | Hex | Use |
| --- | --- | --- |
| Ink | `#09090B` | text, the one filled button |
| Paper | `#FFFFFF` | background, cards |
| Fog | `#F5F5F5` | muted fills, code chips |
| Hairline | `#E5E5E5` | every border, removed diff lines |
| Ash | `#737373` | secondary text on white |

The console takes its greys from the tokens of its theme (`docs/design-system.md`), where 11px text
passes 4.5:1 on every ground it sits on.

Severity is one name per meaning, with a value for each ground, because what is tuned for ink washes
out on paper. Tokens resolve by theme; nothing in code picks a hex.

| Token | Light ground | Dark ground | Tailwind | Use |
| --- | --- | --- | --- | --- |
| Error | `#E7000B` | `#FF4D4D` | `severity-error` | what holds a merge, unhandled exceptions, a firing alert |
| Warning | `#BD7100` | `#FFB020` | `severity-warning` | what takes a person, what did not work, a warning's own level |
| Resolved | `#15963F` | `#2EE59D` | `severity-resolved` | resolved, approved, done: a closed ring, never a fill |
| Info | `#2B7FFF` | `#5B9BFF` | `severity-info` | in flight (a review under way), and the levels below a warning |

The fill values above are for rings, dots and bars and clear 3:1 on every ground of their theme
(`packages/shared/ui/tests/tokens.test.ts` holds them to it). Severity *text* needs more contrast,
so it has its own token — `severity-{name}-ink`, `#B91C1C`/`#92400E`/`#166534`/`#1E40AF` on light
and `#FCA5A5`/`#FCD34D`/`#4ADE80`/`#93C5FD` on dark.

Ink as the ground has greys of its own: card `#171717`, hairline `#262626`, removed line `#404040`,
muted text `#A3A3A3`, text `#FAFAFA` (`ink-card`, `ink-hairline`, `ink-removed`, `ink-muted`,
`ink-text`). The sign-in page is drawn with them. A surface that is dark in both themes carries the
`dark` class, so that its tokens resolve to the dark column: the sign-in page, and the console's
stack, log, code and toast panes.

A state is a ring: the ensō from the mark, small, in the severity's color. Open, part-drawn, closed,
broken, dashed or turning says what the state is without the color (`StateRing`, table in
`docs/design-system.md`). Never a filled card. The words beside it stay ink; the color sits in the
ring. Blue is never branding, only focus and data: a chart draws one blue, and only errors and
warnings keep their own color in it. A primary button is ink on paper, and paper on ink.

## Type

Inter for the interface, JetBrains Mono for the evidence (paths, stack frames, log lines, diffs,
commands, counts in tables). Both load from `@fontsource-variable/*` in `globals.css`.

Scale: Display 44/48 700 · Heading 30/36 600 · Title 20/28 600 · Lead 15/22 600 · UI 13/20 ·
Evidence 12/20 in mono · Navigation 12/16 · Small 11/16. Sentence case everywhere. Letters move
closer from 15px up and nowhere else. Numbers that line up use `tabular-nums`.

## Voice

Say what happened, where, and what to do. Then stop.

- Evidence first: lead with the location or the number. Opinion comes second, one clause.
- Confident, not certain: "will throw" when it will, "may" when it may. Never "potential issue" as a
  blanket hedge.
- The mouse doesn't talk: no puns, no first-person "I noticed". The mascot expresses, the copy
  reports. One dry line is allowed in empty states and 404s.
- Mechanics: sentence case, no exclamation marks, no emoji, ellipsis only for pending ("Reviewing…")
  and in a search field ("Message, file or id…").

## Expressions

`<CatExpression expression="…" animated />`. One per product state, never two at once. The ensō is
the status and stays put; the mouse carries the mood: pose, ear, tail, whiskers, eye, brow, mouth.

| Expression | State | Mouse | Ensō | Glyph |
| --- | --- | --- | --- | --- |
| `idle` | an empty page, and the mouse in the sign-in picture | runs, blinks, tail sways | still | none |
| `reviewing` | reading a diff. No page draws it | lunges forward, focused lid, whiskers spread | a glint scans the rim | none |
| `thinking` | an answer on its way: the overview while it loads, access being checked | lifts its head, eye wanders up, tail taps | draws itself on | three dots |
| `found` | something waits on the overview, a warning not a panic | rears up, ears perk, gasps | pulses outward | `!` pops |
| `approved` | nothing waits on the overview | leaps through, happy eye, smile, blush | closes the circle | check |
| `blocker` | an alert fires | crouches, ears pinned, frowns, sweats | breaks into jittering arcs | `!!` |
| `sleeping` | nothing to do, no match, an address nothing answers | lies down and breathes | dims | z's float |
| `confused` | did not load, is not there, no access | head tilts, eye darts, wavy mouth | wobbles | `?` |

Sizes: 112px on an empty page, 96px on a page outside the console, 84px beside the overview's answer
(not on a phone), 48px and still in an empty panel. Face details register from about 64px; below
that, pose and the ensō carry the state. `crop` trims the frame to the drawing (1010×800), for where
it stands beside or over words.

## Rules

1. The mark and the mouse use their own palette only: ink, paper, vermilion. No gradients, no 3D.
2. One mouse per screen: in the empty state, beside the overview's answer, in the sign-in picture or
   beside the heading of a page outside the console. The navigation, the top bar and a toast carry
   none.
3. Chromatic color only signals severity or data; vermilion lives inside the mark.
4. Backgrounds are flat. Depth is a hairline and a soft shadow.
5. Looping motion belongs to waiting states and the mouse; anything else moves once, briefly, to
   explain a change (`docs/design-system.md`, *Motion*). Alerts arrive, they don't bounce.
6. Below 48px use the favicon cut, and never animate.
7. When in doubt, remove it. The brand is what's left.
