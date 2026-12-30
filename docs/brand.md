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
is the only personality; it reads, notices, never lectures).

Three surfaces: **code review** on the pull request, **errors** from production (through the Sentry
SDKs), **logs and traces** (OpenTelemetry). One mouse across all three.

## Mark

The mouse's face, from the front: two round ears, a few ink strokes, a vermilion nose. The whiskers
are how it senses the code, so every cut keeps them. One drawing in every cut; small cuts are
heavier and have fewer strokes.

| Cut | Use | In `apps/studio/public/` |
| --- | --- | --- |
| Icon | 64px and up: an app's icon, a picture in a post | `icon.svg`, `icon-dark.svg`, `logo192.png`, `logo512.png` |
| Favicon | below 64px: the browser's tab. The 16px layer of the `.ico` is a cut of its own | `favicon.svg`, `favicon.ico` |
| Round | a face among faces: the bot's avatar on GitHub and Slack | `avatar.svg` |

In code the mark is `<CatExpression />`, the idle face. The console draws it only with an
expression; as a logo it stands in the sign-in box, 36px beside the wordmark.

Wordmark is Inter 600, one word, capital C and W: **CodeWhiskers**, in prose as well. Never
all-caps, never a custom letterform, never stacked with a tagline in-app. The mark stands at its
left on the sign-in page and nowhere else. Package scope, repository and the bot's handle stay
kebab-case (`@code-whiskers`): those are identifiers, not the wordmark.

The product is CodeWhiskers; **Whiskers** alone is the worker, who reads the pushes and keeps what
the apps send: "Whiskers reads the next push on its own", "Whiskers is not answering".

## Color

Ink and paper. Chromatic color means severity or data, with one exception: the mark.

The mascot has its own palette, washi, sumi and vermilion, set by `tone` on `CatExpression`
(`ink`, `paper`, `accent` override any of them, CSS variables included). Vermilion belongs to the
nose, and in the sign-in picture to the ring around a bug and the tiles of the mice that found it.
It never colors UI chrome, and it is not Error red.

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
`ink-text`). A surface that is dark in both themes carries the `dark` class, so that its tokens
resolve to the dark column: the console's stack, log, code and toast panes. One that is light in
both carries `light`: the sign-in page.

A state is a ring: an ensō, the open brush circle, small, in the severity's color. Open, part-drawn,
closed, broken, dashed or turning says what the state is without the color (`StateRing`, table in
`docs/design-system.md`). Never a filled card. The words beside it stay ink; the color sits in the
ring. Blue is never branding, only focus and data: a chart draws one blue, and only errors and
warnings keep their own color in it. A primary button is ink on paper, and paper on ink.

## Type

Inter for the interface, JetBrains Mono for the evidence (paths, stack frames, log lines, diffs,
commands, counts in tables). Both load from `@fontsource-variable/*` in `globals.css`.

Scale: Display 44–56 700 · Heading 30/36 600 · Title 20/28 600 · Lead 15/22 600 · UI 13/20 ·
Evidence 12/20 in mono · Navigation 12/16 · Small 11/16. Sentence case everywhere. Letters move
closer from 15px up and nowhere else. Numbers that line up use `tabular-nums`.

## Voice

Say what happened, where, and what to do. Then stop.

- Evidence first: lead with the location or the number. Opinion comes second, one clause.
- Confident, not certain: "will throw" when it will, "may" when it may. Never "potential issue" as a
  blanket hedge.
- The mouse doesn't talk: no puns, no first-person "I noticed". The mascot expresses, the copy
  reports. One dry line is allowed in empty states and 404s, and the sign-in page has the one pun:
  "Ship it squeaky clean."
- Mechanics: sentence case, no exclamation marks, no emoji, ellipsis only for pending ("Reviewing…")
  and in a search field ("Message, file or id…").

## Expressions

`<CatExpression expression="…" animated />`. One per product state, never two at once. Ears, eyes,
brows, nose, whiskers and chin carry the mood; the drawing has the same curves in every one, so one
face can turn into another (the sign-in picture does it).

| Expression | State | Face |
| --- | --- | --- |
| `idle` | an empty page, the logo | looks ahead, blinks |
| `reviewing` | reading a diff: in the sign-in picture | lowered brows, eyes on the line |
| `thinking` | an answer on its way: the overview while it loads, access being checked | looks up, one ear down |
| `found` | something waits on the overview, a gotcha and not a panic | one brow up, a sly smile |
| `approved` | nothing waits on the overview | eyes smile |
| `blocker` | an alert fires | ears down, worried eyes, chin turned |
| `sleeping` | nothing to do, no match, an address nothing answers | ears down, eyes closed, breathes |
| `confused` | did not load, is not there, no access | tilted head, uneven eyes |

Sizes: 112px on an empty page, 96px on a page outside the console, 84px beside the overview's answer
(not on a phone), 48px and still in an empty panel. Below that the moods are hard to tell apart: use
the idle face.

## Rules

1. The mark and the mouse use their own palette only: ink, paper, vermilion. No gradients, no 3D.
2. One mouse per screen: in the empty state, beside the overview's answer or beside the heading of a
   page outside the console. The navigation, the top bar and a toast carry none. The sign-in page is
   the exception: a crowd, and the logo.
3. Chromatic color only signals severity or data; vermilion lives in the mark and the
   sign-in picture.
4. Backgrounds are flat. Depth is a hairline and a soft shadow.
5. Looping motion belongs to waiting states and the mouse; anything else moves once, briefly, to
   explain a change (`docs/design-system.md`, *Motion*). Alerts arrive, they don't bounce.
6. Below 48px never animate.
7. When in doubt, remove it. The brand is what's left.
