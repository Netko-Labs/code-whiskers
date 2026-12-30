# Design system

The contract for every console screen. Brand rules (`docs/brand.md`) still win; code style and
folders follow `docs/conventions.md`. Direction: Sentry's evidence, PostHog's breadth, Linear's
calm. Dark-first with full light parity, dense but airy, hairlines over boxes, one accent (ink /
paper), chromatic color only for severity or data, mono for evidence, motion that explains a state
change and then gets out of the way.

Three ideas carry the console:

1. **The ring is the state.** An ensō, the open brush circle, drawn small, stands wherever
   something has a state: an issue, a review, a finding, an alert, a setup step. Its shape says the state, its color
   how loud it is. One ring per row replaces the edge rule, the dot, the icon and the "New" pill.
2. **One header.** The top bar names the page, counts it and holds its actions. A list starts at its
   toolbar, right under it. Only the page of one thing has a `PageHeader`.
3. **Numbers sit on their evidence.** A total labels the lane, row or chart it was counted from;
   there are no cards of loose statistics.

Contents: [Tokens](#tokens) · [Motion](#motion) · [Shell](#shell) · [Components](#components) ·
[Page anatomy](#page-anatomy) · [Pages](#pages) · [Code review](#code-review) ·
[Telemetry](#telemetry) · [Empty, loading and error](#empty-loading-and-error) ·
[Accessibility](#accessibility) · [Copy](#copy) · [Where things go](#where-things-go) ·
[References](#references)

## Tokens

All tokens live in `packages/shared/ui/src/styles/tokens.css` (values) and `motion.css` (motion).
They resolve by theme; a component never picks a hex. Use the Tailwind names below.

### Color

| Use | Class | Notes |
| --- | --- | --- |
| Shell ground behind the sidebar and panel | `bg-canvas` | the sidebar is `bg-sidebar` (= canvas) |
| Page / panel surface | `bg-background` | the inset panel and every page |
| Raised box, popover, dialog | `bg-card`, `bg-popover` | dark: one step lighter than background |
| Row hover / selected | `bg-surface-hover`, `bg-surface-selected` | translucent, work on any ground |
| Band / code chip / group header | `bg-surface-subtle`, `bg-muted` | |
| Every border | `border-border` | 1px hairline; `border-rule-soft` between rows, `border-rule-strong` for emphasis |
| Text | `text-foreground`, `text-body`, `text-muted-foreground`, `text-faint` | primary → hint; all four pass 4.5:1 on every ground, so never fade text with opacity |
| Severity fill (rings, dots, bars) | `bg-severity-{error,warning,resolved,info}` | never a filled card |
| Severity text | `text-severity-{name}-ink` | contrast-safe in both themes |
| Charts | `bg-chart-1` | one blue, whole or pale (`/50`, `/30`, `/25`); errors keep their red and warnings their amber |
| Focus | `ring` (blue) | via `focus-ring` utilities, never custom outlines |

`ink`, `paper`, `fog`, `hairline`, `ash` and `ink-*` are fixed brand constants for surfaces that are
dark (or light) in both themes, e.g. code panes. A pane that is dark regardless of theme carries the
`dark` class so tokens inside it resolve dark (toasts, log and stack panes), and `text-foreground`
beside it: an inherited color was resolved outside, so its buttons would be ink on ink in light
mode. The `light` class does the same for a surface that is light in both themes: the sign-in page.

### Type

| Step | Class | Use |
| --- | --- | --- |
| Display 44–56 | `text-display font-bold` | the headline of the sign-in page, and nothing else |
| Heading 30/36 | `text-heading font-semibold` | the one sentence of the overview, and of a page without the console around it |
| Title 20/28 | `text-title font-semibold` | the name of one thing (`PageHeader`); in mono the total of a chart's lane |
| Lead 15/22 | `text-lead font-semibold` | what a dialog or an empty state calls itself |
| UI 13/20 | `text-ui` | console body, rows, menus, buttons, fields — the default |
| Evidence 12/20 | `font-mono text-xs leading-5` | paths, frames, log lines and ids that stand by themselves, and the fields that take them (`EVIDENCE_FIELD`) |
| Nav 12/16 | `text-nav` | sidebar rows, workspace switcher, search button, user menu — a step under the page |
| Small 11/16 | `text-2xs` | labels, meta, column headers, hints |

Inter for product, JetBrains Mono (`font-mono`) for evidence: ids, shas, paths, stack frames, counts
and ages in tables. Its ligatures are off, so `--flag` and `https://` read as they are typed. A
value alone is evidence; with words beside it, it is a phrase and set in Inter ("5 rules", "synced
6m ago"). Only a total keeps its number in mono, with what it counts beside it in Inter. The name of
a person, a project or a repository is a word. What an app calls something (a tag, a header, an
attribute) is evidence, our own label for a fact is not. Numbers that line up use `tabular-nums`.
Sentence case and curly apostrophes everywhere. A heading and a text in the middle of a page are
`text-balance`, a paragraph at the left `text-pretty`: neither leaves one word alone on a line.

### Density, radii, elevation

- Spacing tokens: `h-row` (36px list row), `h-row-compact` (30px), `h-topbar` (44px), `w-sidebar`
  (240px), `w-rail` (52px), `px-gutter` (the page gutter: 24px, 16px on a phone).
- Controls have three heights, `h-control-xs` (24px, beside a row's text), `h-control-sm` (28px,
  toolbars, headers, dialogs) and `h-control` (32px, forms); the sizes of `Button`, `Input`,
  `NativeSelect` and `Segmented` are these, so never write an `h-7`. Under a finger
  (`pointer: coarse`) each is 8px taller and the text of a field is 16px, because iOS zooms into a
  smaller one.
- **A finger gets 40px**, everywhere: no row and no field is lower under one, and whatever is drawn
  smaller takes `tap-area`, which answers on 40px in both directions and moves nothing. `Button`,
  the toolbar's controls and the links of `text-link` have it; a control with a small height of its
  own needs it too, which a test checks. A line that truncates around such a link, or a link that
  truncates itself, takes `tap-room`, or the ellipsis cuts that area off; one that ends after some
  lines clamps a `span` inside the link, because the next line would show in that room. What stands
  under another thing one can press needs the room itself: the area of whatever comes later wins.
- Radius: `rounded-xl` (12px) for panels, dark panes and dialogs, `rounded-lg` (8px) for controls of
  32px, fields and menus, `rounded-md` (7px) for controls of 24 and 28px, `rounded-sm` (6px) for
  what stands in a line of text, `rounded-full` for faces and pills.
- Elevation is a hairline and a soft shadow: `shadow-panel` under the page's panel, `shadow-overlay`
  under what floats over it (menus, popovers, dialogs, toasts, a chart's readout, the bar for picked
  rows), `shadow-raised` under the chosen part of a `Segmented` and the sidebar's search button. A
  button has none.

## Motion

Tokens: `--motion-fast` 120ms, `--motion-base` 180ms, `--motion-slow` 240ms; easings
`ease-out-quart` (default for transitions) and `ease-out-expo` (entrances).

| Utility | Use |
| --- | --- |
| `animate-enter` | fade in: crumbs, counts, swapped content |
| `animate-enter-up` | 4px rise: empty states, toasts, page content |
| `animate-enter-scale` | 97% → 100%: chips, badges appearing |
| `animate-enter-right` | detail panes sliding in |
| `stagger` (on a parent) | children rise one by one, 24ms apart, capped at 12 |
| `skeleton` / `<Skeleton>` | loading placeholders (never `shimmer`: that one is shadcn's, for text) |
| `animate-live` | the ring behind `LiveDot` |
| `animate-ring` | a `running` ring turning |
| `animate-highlight` | a row that just arrived over realtime |
| `animate-draw` | sparkline stroke drawing in |
| `duration-fast` / `duration-base` / `duration-slow` | with `transition-*`, which is as fast as `duration-fast` on its own |

Rules: motion explains a change (arrived, moved, opened); 120–240ms, ease-out, no bounce, no loops
except waiting states (`skeleton`, `LiveDot`, a running ring, the mouse). A pointer changes a color,
an underline or a background and never moves a thing. What folds has a chevron that points right and
turns down: at the end of a row, before the label of a band or a branch. Alerts arrive, they don't
shake. Route changes cross-fade the page panel only (View Transitions, path changes only;
search-param changes never animate). Reduced motion zeroes every token: nothing moves, fades become
instant, `EmptyState` keeps the mouse still. It comes from the OS setting or from Settings → Account
→ Motion, which sets `data-motion="reduce"` on `<html>` (`useMotionPreference`, restored by the
shell with `useStoredMotion`); read it with `usePrefersReducedMotion` from `@/shared/motion`, never
`matchMedia` directly. Never add an animation library; CSS covers it.

## Shell

`components/console/console-shell`: the sidebar sits on the canvas, the route renders inside an
inset panel (`rounded-xl border shadow-panel`) with a 44px top bar. Below `lg` the icon rail is the
nav: a door into each surface (`RAIL_ITEMS`) and **More**, the whole sidebar in a sheet. Below `md`
the page fills the screen and `ConsoleTabBar` sits under the thumb: the four places you act
(`TAB_ITEMS`) and the same More. What the browser draws above it has the ground of the page in
either theme (`ThemeColor`).

- **Sidebar** (`console-nav`): workspace switcher (GitHub installations; "Connect GitHub" when none;
  what it picks is `?org=` and goes along from page to page), search button (⌘K), `NAV_PRIMARY`
  (Overview, then the inbox buckets), collapsible `NAV_GROUPS`, the six projects at hand
  (`projectsAtHand`: opened in this browser last, then heard from last; listed by name, so a row
  keeps its place), account menu (theme, shortcuts, Account, API keys, Settings, sign out). `[`
  folds it to the rail.
- **Where you are** is lit in the sidebar, the rail and the phone's tabs alike (`isNavActive`): on
  the page itself, the pages under it, and what its item `covers` elsewhere (a review belongs to
  Pull requests). More is lit when nothing beside it is. The lit row is scrolled into view inside
  the navigation alone (`revealIn`, `@/shared/dom-events`); `scrollIntoView` would take the page
  along.
- **Top bar** (`console-topbar`): the page's one header. Breadcrumbs come from the URL
  (`crumbsFor`), the last one of a pull request from its number, of a rule from its name; on a list
  page it is the `h1` (`isHeading`). `<TopbarMeta>` puts a count or a live dot beside the name,
  `<TopbarNote>` words ("Synced 6m ago", with `isTrouble` "1 failing"), `<TopbarActions>` the page's
  buttons on the right (one primary, icon-only below `md` when there are two). The buttons keep
  their width; what gives way is the page's name. Under 375px `NewLabel` says "New" alone, because
  the name beside it says of what. On a phone the earlier crumbs become a back chevron. The bell
  lists what is assigned to you, then what the inbox gained in the last week. Yours take at most
  half of its ten lines while there is other news, so what just broke always rings. Each line opens
  that issue, review or rule, what was read stays read in this browser, and what did not fit is
  counted at the foot.

  ```tsx
  <TopbarMeta>{formatInteger(total)}</TopbarMeta>
  <TopbarActions><Button size="sm" onClick={add}><NewLabel thing="note" /></Button></TopbarActions>
  ```

- **Command menu** (`command-palette`): issues by title, pasted id or stack trace and pull requests
  by title, `owner/repo#n` or pasted link, each with its ring, then every page, every project and the
  actions, which work from any page. Of a stack trace only the error is looked for (`errorLineOf`), as
  in the search on Issues: no title holds the frames. It says "Searching…" while an answer is due,
  what was not searched when one failed, and "Nothing matches" only once everything has answered.
  Every word typed has to be in a line. A test holds the menu to the route tree, so a new page is
  found or the test says so.
- **Shortcuts sheet** (`shortcuts-sheet`, `?`) lists `SHORTCUT_GROUPS`, less what this window has no
  use for and the single keys while they are off. A test compares its keys for the inbox and for an
  issue with the `aria-keyshortcuts` on their buttons, so a new key goes on both.
- **Tab titles** come from the same breadcrumbs (`titleFor`): the page, then its place. A page of
  one thing calls `useTabName(name)` once it knows what it shows; until then the address names the
  tab. The inbox's says how much waits, "Inbox (18)", by the sidebar's number (`useBucketCount`). A
  page without the console around it goes by its heading.
- **Toasts** (`console/shared/flash`): `flash(message, onUndo?)` for what happened, which is only
  said, and `flashFailure(message)` for what did not, which carries a broken ring. 3.6 s, 7 s with
  Undo or a reason to read, and longer while someone points at it. `z` presses Undo, which is the
  whole page away for Tab, and "Undone" answers: what comes back may be on another page. They stand
  above an open dialog, and are heard over it.
- **An outage** is said once, for every page: `OutageNote` (`console/shared/outage`) beside the
  page's name, on a phone in a line over the tabs, reads "Reconnecting", or who is silent. It steps
  back while the page says so itself, as every `ErrorState` does; a page with words of its own for
  it has an `OutageSentence`, because a read that failed does not tell whether Whiskers, studio or
  the network was away. The shell asks studio's health check only once a read got no answer
  (`watchOutages`), then ever more slowly until it is over, at once when the browser has a network
  again, and reads again whatever failed on the page that is open. While everything works only a
  page that says "Live" asks. No page reconnects or polls for this by itself. The code of every page
  is fetched two seconds after the first (`usePagesAtHand`), so a page never opened before opens
  without studio too.
- **A page that throws** is replaced in its place (`PageFailed`, the router's default); the console
  around it goes on, and "Try again" loads it anew. What threw around the pages is `AppFailed`
  (`components/core/root`). **An address no page answers** says so inside the console when it starts
  with `/console` (`PageNotFound`), with the address in the top bar, and on a page of its own when
  not. Pages without the console around them are under [Outside the console](#outside-the-console).
- The first Tab stop is **Skip to content**, past the nav and the top bar.
- Adding a page: give it a route under `routes/console/`, then add its item to `NAV_GROUPS`
  (`shared/console-data/values/nav-groups.ts`) and it appears in the sidebar, palette and
  breadcrumbs. A `g` jump goes in `GO_TARGETS` (`components/console/lib/values.ts`), which also
  feeds the shortcuts sheet. Addresses are typed `ConsolePath`, read off the route tree, so one that
  no route answers fails the type check.
- Moving a page: leave a route of only a `redirect` behind, as `routes/console/members.tsx` does,
  and its line in `src/addresses.test.ts`. An address that is neither gets "not found".

## Components

Shared UI lives in `apps/studio/src/components/shared/*`; import through each barrel. Low-level
primitives (Button, DropdownMenu, Dialog, Tooltip, Skeleton, Kbd, Command…) come from
`@code-whiskers/ui/components/*`; icons from `@tabler/icons-react` at `stroke={1.75}`.

### Page — `@/components/shared/page`

`Page` (the route's scroll container: every navigation starts it at its top and Back returns to the
old place, so one that must not move the reader passes `resetScroll: false`), `PageBody`
(`width="default" | "narrow" | "full"`), `PageHeader` (the page of one thing: `lead`, a gauge or a
ring in `size="lg"`, which the header centres on the first line of the title; the title, `meta`
evidence, actions; `titleAs="h2"` in a pane beside a list, where the top bar has the page's `h1`),
`PageTabs` (`placement="toolbar"` inside a `Toolbar`; a tab that is a page of its own takes its
address, `to`, and is a link), `Section` (a heading over its content, never in a box; its heading
line is as high as a control with or without one, so two beside each other start together, its
buttons are on that line and its description under both),
`KeyValueList`/`KeyValue` (detail rail; a long value wraps, never cut), `SettingRow` (label and
description left, control or value right, a hairline under it; `htmlFor` ties the label to the
control), `Anchor` (what an address names after its `#`: it comes with its data, scrolls to itself
and stays there while what is above it loads), skeletons `PageHeaderSkeleton`, `SectionSkeleton`,
`KeyValueSkeleton`.

Evidence with a rail beside it has one set of columns, `PAGE_COLUMNS` (`RAIL_COLUMNS` without the
padding), inside a `Page` that is a `@container`: the rail is 280px from 64rem of the page, 320px
from 72rem, 48px away, and under the evidence before that. A rail that is short, or scrolls by
itself, stays in view with `RAIL_STICKY`. Never write these widths into a page.

```tsx
<Page>
  <TopbarMeta>{releases.length}</TopbarMeta>
  <Toolbar>
    <ScopePicker />
    <PageTabs label="Release filter" items={tabs} placement="toolbar" />
    <ToolbarSpacer />
    <ToolbarSearch value={q} onValueChange={setQ} placeholder="Version or commit…" />
  </Toolbar>
  <DataList label="Releases">…</DataList>
</Page>
```

### Toolbar — `@/components/shared/toolbar`

`Toolbar` is the row under the top bar, on every list in this order: the `ScopePicker`, the tabs,
the filters, `ClearFilters`, `ToolbarSpacer`, `ToolbarSearch`, `SortMenu`, the range.

- **The scope** is one repository, or a project nobody linked to one yet. Its menu starts with what
  needs somebody, finds the rest by name, and names an owner only where the list holds more than
  one. When GitHub renames what is picked, or its organization, an open tab goes along
  (`useFollowedNames`); an address kept from before says that nothing by that name is here.
- **A filter is one button** that says what it filters by and, once something is chosen, what that
  is. `FacetMenu` takes one choice (`allLabel` lifts it), `FilterMenu` several ("Lessons +2"),
  `FilterToggle` is on or off. Each has an icon. One choice closes its menu, several leave it open.
  A choice the list no longer offers still says its name, and a short list says why in its menu
  (`note`).
- **`ClearFilters`** follows the last of them while the page is filtered, typed words included.
- **`FilterChips`** name only what a link narrowed the page to and no button shows (one project's
  releases, an attribute of a log line), on a line under the rest. Nothing is said twice.
- **`ToolbarSearch`** is controlled; `/` focuses it. Its placeholder names what it looks in:
  "Message, file or id…". Words narrow the list while they are typed, and the address keeps them
  (`?q=`), so a reload and Back show the same rows: `useListSearch` of `console/shared/list-search`
  where the whole list is loaded, `useDebouncedText` of `@/shared/debounced-text` where the worker
  looks. What must not be applied half typed (`status:500`) waits for Enter: pass `onEnter` while
  something does, and the field has the key to press or tap. `TOOLBAR_BUTTON` styles any extra
  trigger the same way.

`Segmented` is a choice of two to five, all in view (a theme, a period): one tab stop, and the arrow
keys move and choose. `isMono` is for ranges, an option's `count` says how much is behind it. Where
the choices are links, `SEGMENTED` goes around them and `SEGMENT` on each: the chosen look follows
the `aria-current` a router link sets on itself.

The toolbar reads its own width, not the window's. Under 960px the tabs take the last line, on the
hairline, the sort keeps its icon and the range its short name ("24h"). Under 672px the scope, the
search and the sort fill the first line and the filters start the second; without a search the scope
takes what the line has left. "Clear" ends the filters' line, where it pushes nothing away when it
comes. A toggle that is the one filter of its list (Show done, Mine, Critical and high) would stand
alone there: `isOnly` ends the first line with its icon, which has to say enough by itself, and
leaves out "Clear", since that icon and the field's own cross undo all there is. A menu has to keep
naming what is chosen, so `isOnly` puts it at the end of the tabs' line (Environment on Releases,
Kind on Memory), "Clear" before it: its right edge stays put while it is open. A range with nothing
beside it gets the sort, in words (`isSpelledOut` on Services). Tabs that still don't fit scroll
sideways in their own box, with the active one in view. On a phone the toolbar scrolls away with its
list. The parts that take a place of their own are known by their `data-toolbar`, never by where
they stand: an open popover puts a focus guard in front of its trigger.

```tsx
<Toolbar>
  <ScopePicker />
  <PageTabs label="Status" items={tabs} placement="toolbar" />
  <FacetMenu label="Release" allLabel="All releases" icon={IconTag} {...release} />
  <FilterToggle label="Mine" icon={IconUser} isOn={isMine} onToggle={toggleMine} />
  <ClearFilters isShown={isFiltered} onClear={() => update(NO_FILTERS)} />
  <ToolbarSpacer />
  <ToolbarSearch value={q} onValueChange={setQ} placeholder="Message, file or id…" />
  <SortMenu value={sort} options={SORTS} onValueChange={setSort} />
</Toolbar>
```

### Lists — `@/components/shared/data-list`

`DataList` (one tab stop, roving focus; stagger on mount), `DataRow` (`render` makes it a link or
button; `isSelected`; `density`), row parts `DataRowLead` (the ring, a face or an icon),
`DataRowText` (title + description), `DataRowMeta` (one value, in mono: an age, a sha),
`DataRowNote` (words: "5 rules"; of both, `isOptional` goes first when space runs out),
`DataRowTrail`, `DataListHeader` (column labels), `DataGroupHeader` (the band over a group),
`DataListSkeleton`.

- **Height** is the list's, never the page's: 36px for one line, 52px for two, 30px for `compact`
  rows beside something bigger. `density="auto"` is for rows that always have more than one line,
  `density="columns"` for one line beside columns of its own (Releases, Projects).
- **What stands where**: the ring is on the line of the title. What ends the row stands in its
  middle: its numbers, its button, the age last. Where the row folds the age moves up to the title's
  line; a button stays in the middle, or goes under the words when they need the width.
- **Short of room** a name is cut last. What stands beside it on one line wears `GIVES_WAY` with the
  least it may shrink to (`basis-10`), and a line that folds ends on the dot between two facts,
  never starts with it: `FACT_DOT` (`@/shared/facts`). Why a row is here and where goes into
  `facts` of `DataRowText`: a narrow row shows all of it, breaks no name at its hyphen, and lets a
  sentence flow (`isSentence`). A row that writes that line itself puts it into `RowFacts`, one
  child a fact: a dot outside the block of its fact starts the next line in Safari. A name that may
  fill a line of its own is its `lead`.
- **Column labels** are a `DataListHeader`. A table that draws its own rows wears `COLUMN_LABELS`.
- **Bands** by kind, owner or state say how many they hold. A band of time never does: a list by
  time ends where a page does, and its last day goes on after it.
- **Keys**: ↑↓, `j` `k`, Home and End move along the rows. `j` or `k` from anywhere on a page goes
  into its first list, where it was left; a trace's tree enters the same way (`useListEntry`). Back
  from what a row opened puts the focus on that row, or on the one that took its place when it was
  dealt with there. A page that walks its list itself (the inbox, by address) says `hasOwnKeys`, and
  its keys act on what is open: there the focus goes to no other row by itself. A table that draws
  its own rows (Services) spreads `useListKeys` on its `tbody` and marks each row
  `data-slot="data-row"`; the first link of a row is what Enter opens, and wears `ROW_LINK`.
- **Hairlines** end every row of a list that runs edge to edge. `isInset` (on the list and its
  skeleton) is for one inside a padded page: it has none, its text starts on the heading's edge and
  only the hover reaches past it.
- **Controls**: a row that can be picked passes its checkbox as `control`: it is laid over the row,
  beside the link, because a control inside a link is invalid. A row with a switch, a menu or a
  second link of its own takes no `render`: the link or button that fills it wears `ROW_LINK`, and
  the others sit beside it as `ROW_CONTROL`, over the link and under the toolbar. One that waits
  still takes its press there, or a double click would open the row.
- **A row's menu** is a `RowMenu` (`console/shared/row-menu`): its verbs in plain words, no dots
  after the one that opens a dialog, and `RowMenuDelete` last, under a line.
- **Opening in place**: the row is a button with `aria-expanded` that ends in a `DataRowChevron`,
  and what it opens is its `detail`, a `DataRowDetail` under it and on the same ground.

`DataListFooter` is the end of every list. While there is more than is on screen it says how much of
it is there ("100 of 214 issues") and takes `more` (`noun`, `isLoading`, `isError`, `onMore`, and a
`label` when "Load more" can be said better); a next page that did not load is named and asked for
again in that same place. The last page takes the button along, and the keyboard goes on at the
first row it brought. With everything on screen the footer holds the one thing to know about the
list, or is left out.

A list that comes whole and may grow without an end (notes, repositories, projects, saved queries)
is a `LongList`: 250 rows at a time, and the footer brings the next. Its bands count all they hold,
and a search looks through all of it.

A list is a container (`@container/list`): under 672px of its own width a row folds, title over
description, and optional evidence drops. The title takes a second line before it is cut; a
description does where the row says `isWhole`, because the end of it matters as much. That is how
the same list works on a phone and in a split pane; never branch on the viewport inside a row. A row
with columns folds in two steps: under 896px, half a wide screen, its words already stack, because a
name cut by its own columns looks like the next one; under 672px the columns go.

A title somebody wrote reads in its own direction, or a long Hebrew one shows only its end:
`DataRowTitle` and the `h1` of `PageHeader` have `dir="auto"`, and so does the element that cuts
such a text elsewhere. Both are as wide as their words: given the rest of the line (`flex-1`), such
a title starts at its far end, away from its ring. Beside its repository on one line it is an
element of its own, and somebody's name at the start of a sentence stands in a `<bdi>`, which leaves
the direction to the sentence; a long one is cut there, not the verb behind it.

```tsx
<DataList label="Issues">
  {issues.map((issue) => (
    <DataRow
      key={issue.id}
      isSelected={issue.id === selectedId}
      render={<Link to="/console/issues/$issueId" params={{ issueId: issue.id }} />}
    >
      <DataRowLead><StateRing {...issueRing(issue)} /></DataRowLead>
      <DataRowText title={issue.title} description={issue.culprit} />
      <DataRowNote isOptional>{countOf(issue.eventCount, 'event')}</DataRowNote>
      <DataRowMeta>{formatAge(issue.lastSeen)}</DataRowMeta>
    </DataRow>
  ))}
</DataList>
```

### Links — `@/components/shared/text-link`

A link in the text is one of four, and nothing else draws its own underline:

- **`INLINE_LINK`** inside a sentence: underlined, because color alone does not tell it from the
  words around it.
- **`QUIET_LINK`** on a name, an id or a number that leads somewhere: it looks like the evidence it
  is until pointed at.
- **`WayOn`** at the end of a heading or a list, to the page with all of it, by its name in the
  sidebar: "Open in Live logs →".
- **`ExternalLink`** leaves CodeWhiskers, in a new tab: "Edit on GitHub ↗".

All four are as big as a finger needs; only the links in a text somebody wrote stay as high as their
line (`PROSE_LINK`), or one would cover the next. A step someone should take is a button, also where
it navigates (`buttonVariants` on the `Link`). To a list it says See ("See logs"), to one thing Open
("Open the review"): "Open issues" are the ones nobody resolved.

### Split view — `@/components/shared/split-view`

`SplitView list={…} detail={selected ? <Detail /> : null}`: resizable list + detail
(react-resizable-panels). The list keeps its identity when the detail opens; the detail slides in.
On a phone one of them shows at a time: pass `onBack` (clear the selection) and `backLabel` (the
list's name), and open the detail only for an explicit selection. `backActions` stand at the end of
that line: the inbox puts the way to the next item there (`TriageStepper`, what `j` and `k` are to a
thumb). Focus moves to the way back and returns to the row it left. An item opened from the list is
left by a step back in the history (`useUncover`), so the phone's own Back passes the list once, not
once per item read. Use for inbox-style triage; full pages for anything linkable on its own.

### States — `@/components/shared/empty-state`

`EmptyState` (`expression`, `title`, `description`, one `action`, one quieter `secondary`,
`size="page" | "inline"`) fills the page where its list has nothing. What a filter left of a list,
and a section inside a page, take `inline`. The other three are made of it:

- **`NoMatches`**: a filter or a search left nothing. It makes the sentence from the `noun`, the
  `query` and whether something else narrows the list, and offers to clear them. On a tab the noun
  names what was looked through: "No unresolved issue matches …". A way to something that does match
  (`action`) comes before clearing, a wider place to look (`secondary`) after it. It is a status:
  whoever is still typing hears it. A menu says `nothingMatches(query)`. Both quote what was typed
  with `quoteOf`, a pasted stack trace by its beginning.
- **`NotFound`**: the page of one thing that is not there, with the way `back` to its list.
- **`ErrorState`**: it did not load. The `title` names what: "Releases did not load", "The release
  did not load". The reason comes from the frame (`ErrorDescription`, which the shell fills with
  what it knows of an outage or of a refusal), so a page gives a `description` only when it knows
  what still works. A refusal is said in the server's own words; where it refused the question
  itself, such as a scope of more than 1,000 projects, they say what may help in place of "Try
  again", also in a `LoadNote`.

Where one stands in for a whole record its title is the page's `h1` (`isPageTitle`, which `NotFound`
has on), because no other heading is there. `LoadNote` is for a part of a page: one line that names
what did not load, beside everything that did, with its own retry (`isPending` while it is only
slow, `isStrip` across the page over a list).

```tsx
<EmptyState
  title="No releases reported"
  description="Set release in Sentry.init and every event carries it."
  action={<Link to="/console/projects/new" className={buttonVariants({ size: 'sm' })}>Set up a project</Link>}
/>
```

### Numbers — `@/components/shared/stats`

`Sparkline` (plain SVG, `line` or `bars`, colors follow `tone`; cheap enough per row; `max` puts
every row of a list on one scale, so a release with 3 errors looks quieter than one with 300),
`formatInteger`, `formatCount` for a count in a column ("99,999", then "128.4K"),
`countOf(3, 'issue')` for "3 issues" and `nounFor` for the noun alone. A number labels the thing it
counts: there is no page of loose stat cards, usage included (`settings/general/instance-usage`).
Charts are drawn with `div`s and SVG on shared columns, without a library.

Numbers, months and weekdays are written in English and clocks run to 24, whatever the browser's
language: the words around them are English. So no bare `toLocaleString()`; a date takes `'en-US'`
and `hourCycle: 'h23'`. A date and its clock are two formats with a comma between them
(`Dec 23, 14:02`), never one, because each browser joins them its own way. A span inside one day is
closed (`Dec 23, 21:30–22:30`), one that names a second day is not
(`Dec 22, 21:30 – Dec 23, 09:30`).

Browsers are told not to translate the pages (`RootDocument`): that swaps the text nodes React
holds, and the next change breaks the page.

What the colors of a chart mean stands on the line above it, its peak at the right end of that line.
A chart drawn on columns reads through `useChartCursor` (`console/shared/chart-cursor`): hover, a
tap or the axis' arrow keys pick the column to read out. A finger never hovers away, so a tapped
column stays until the next press outside `frame`; a finger that went on to scroll picks none.

### Status — `@/components/shared/status`

`StateRing` is the console's one status mark:

| `state` | Drawn as | Means | For example |
| --- | --- | --- | --- |
| `open` | a ring with a gap | waiting on someone | an unresolved issue, one back from the archive, a pull request that needs changes, a release whose new issues are open, a quiet project, a key nobody used yet |
| `progress` | an arc over a faint track, `value` 0–1 | part done; at 0 only the track | 2 of 3 findings fixed, a queued review |
| `closed` | a full ring and a check | finished, or works | resolved, ready to merge, armed, a project that receives, the deploy that runs now |
| `broken` | three arcs | came back, failed, firing or cut off | a regression, a failed review, a rule with nobody to tell, a release that brought issues back, what a limit turned away |
| `dashed` | a dashed ring | put away, or nothing in it | archived, snoozed, muted, dismissed, a push nobody read, a rule that waits for its first destination, a replaced deploy, a revoked or disabled key, a project that never received anything or takes nothing any more, a setup step nobody could check |
| `running` | a turning arc | in flight | a review reading a push, the wait for a project's first event |

`tone` is how loud it is right now: an open issue everyone knows is grey, and takes its level's
color only while it is new, spiking or back. If every row of a list is red, none of them is. A
closed ring is green where somebody waited for it (resolved, ready to merge, done, a setup's first
event) and grey where something merely works (armed, delivered, receiving, running, in use). `isNew`
fills the centre (nobody has dealt with it), `size` is `sm` (beside small text), `md` (rows), `lg`
(page headers). Never pick a state in a component: the mapping from a real thing lives in
`console/shared/ring-state` (`issueRing`, `loopRing`, `roundRing`, `findingRing`, `reviewRing`,
`alertRing`, `firingRing`, `destinationRing`, `releaseRing`, `deployRing`, `projectRing`,
`signalRing`, `keyRing`, `setupStepRing`, `arrivalRing`, `traceRing`, `itemRing`) with tests, and
gives the `label` too. The words beside a ring always say the state; without them pass `label`.

`EnsoGauge` is the same ring as one large brush stroke with a figure in the middle, for the one
number a page is about: findings fixed on a review, setup steps done. At most one per page.

`LiveDot` is a pulsing "Live" / grey "Paused"; a page that refreshes itself shows `LiveStatus`
(`console/shared/live-status`), the same dot while changes really arrive and nothing while they do
not, never a fixed "Live": the socket is up, and studio heard the worker in the last half minute.
The page asks for that (`useIsLive`), because a worker that is down looks like a quiet one.
`SeverityDot` is that dot alone, and what stands before each error of a trace. A log line's level is
a word in its color, a chart's key a small square in it. `Tone` is
`'error' | 'warning' | 'resolved' | 'info' | 'neutral'`; `TONE_DOT`, `TONE_INK`, `TONE_STROKE` map
it to classes.

A person is a `PersonAvatar` (`console/shared/console-ui`), their picture or their initials: `xs` in
the place of a row's ring, `sm` beside a sentence, `md` to `xl` where the person is the subject.

### Changes that fail, ask or can be taken back

- **Failed**: say what was not done, then why:
  `` flashFailure(`Not saved: ${failureReason(error)}`) `` (`@/shared/failure-reason`). By the time
  a decision fails the inbox shows the next item, so it says of what: "checkout#421 was not changed:
  …". A refusal answers with the server's own sentence, anything else with "the server did not
  answer". "Try again in a moment" is for what can be over by then: a limit says how long it lasts,
  "in 23 minutes", in the toast and not in a note that stays, where the number would go stale. Never
  show a route or a status.
- **What the worker lacks** (a variable, a key, a model) is said in its own words, as a sentence
  with the names of variables set as code (`workerSentence`, `console/shared/worker-words`), and the
  button beside it leads to where that is set: `remedyOf` (`console/shared/setup-checklist`) knows
  it from the words, for a setup step and for a review that failed.
- **Can be taken back**: do it, and put Undo in the toast (`flash(message, onUndo)`). No question
  first. The toast says of what, "#421 is done", because the next item is open by then. An undo
  takes back one's own decision and no other: what a teammate changed since stays, and the toast
  says so (`undoOwn`, `console/shared/own-undo`): "Not undone: Teo Varga changed it since.", "Undone
  for 3 of 5. Teo Varga changed the rest since."
- **Cannot**: one dialog asks (`console/shared/confirm-dialog`): `ConfirmAction` around the button
  that does it, `ConfirmDialog` when a menu opens it or the answer takes a while. The question names
  the thing and its noun ("Delete the key Laptop?"), the words say what stops working, `evidence`
  lists what goes along, and the answers are "Keep it" and the verb ("Delete key"). `typed` also
  asks for the name, for what takes other people's data along. `isDestructive={false}` is for what
  reaches others but takes nothing away; its way out is "Cancel".
- **Two people at once**: a form sends only what was changed in it (`changesBetween`,
  `@/shared/changes-between`), and the server keeps the rest: it may be somebody else's by now.
- **Leaving a draft**: a form with a `SaveBar`, or long enough to be a page of its own, asks before
  a link, a key, the back button or a closed tab drops what was typed (`LeaveGuard`,
  `console/shared/leave-guard`): "Keep editing" or "Discard changes", under a line that says what
  stays as it was. However many of them are unsaved, the page asks once. A comment asks nothing: its
  draft stays with its writer in that tab, over another page, a reload and signing in again.
- **The focus never falls to the page.** What answers a question often takes the row that asked
  along; the dialog hands the focus to what is around it, and so does a button that takes its own
  row away, clears what it stands for or is exchanged for another (`useFocusAround`): a list, a
  group of actions, the row picked last under the bar for many, or else the page. In the inbox a
  decision takes the pane along, and the focus goes to the row that opens next. Save and Discard
  that show only while something is unsaved give it back to the field that changed
  (`useBackToField`, both in `@/shared/dom-events`). `ShowMore` leads on to the first entry it
  showed.
- **A double click acts once.** What the first half put under the pointer does not get the second:
  the next item, the row under a menu that closed, Reopen where Resolve was. The shell drops it, by
  mouse and by finger, for every page (`useStrayClicks`, `@/shared/dom-events`).
- **A button that changed by itself is read before it acts.** A teammate's decision turns Resolve
  into Reopen under the hand, and a press that was on its way meant Resolve. What decides about one
  item goes through `useSteadyPress` (`console/shared/steady-press`): in the first second such a
  press changes nothing and says what happened, "… was not changed: it was resolved a moment ago."
  What the reader changed is no surprise: after their own decision, its Undo or a refusal the next
  press counts at once.
- **An answer leads on only while its page is open.** Whoever went on before it came is told, and
  stays where they are: ask `useStillHere` (`@/shared/still-here`) before a `navigate` in
  `onSuccess`.
- **When** (`@/shared/format-date`): `formatAge` in a column of ages (`4m`), `formatAgo` in a
  sentence (`4m ago`, `just now`), `formatDateTime` in the tooltip of either, `formatMessageTime`
  (`14:02`) or `formatTimeOfDay` (`14:02:07`) for a clock alone. A page stays open for hours, so
  whatever renders ages calls `useMinute()`, once, above them: they keep counting while nothing new
  arrives (`src/ages.test.ts` names a page that forgot). It tells everybody on the full minute, so
  two places that show the same age agree. What judges by the time (a snooze that runs out, a day
  that ends) takes `now` as an argument, `useConsoleItems` hands it on.

### Forms

- **What is made, named or changed away from its own page** opens in `FormDialog`
  (`console/shared/form-dialog`), 512px wide, called like the button that opened it ("New key"),
  with `FormDialogFooter`: Cancel, the verb, and beside them what went wrong, because a toast is for
  what worked. A press outside does not close it, Escape does. `returnTo` is where the focus goes
  when the empty page's button left with the first of its kind; the form reads the list again before
  it closes, or that place is not there yet. `useDialogSubject` keeps what a dialog is about while
  it fades.
- **A field** is a `FormField` (`console/shared/form-field`): label, control, and under it either
  the `hint` or the `problem`, which takes its place. Nothing is wrong before the first try to send;
  then the first problem gets the focus (`focusFirstProblem`) and each one leaves as it is fixed.
- **What takes evidence** (a path, a URL, a number) wears `EVIDENCE_FIELD`, 12px mono. A placeholder
  that is an example looks the same; one that says something ("Paste a key") adds
  `WORDS_PLACEHOLDER`.
- **A choice** of plain words is a `Segmented`; one whose options need a line each to tell them
  apart is a `ChoiceField`, the hints on one column.
- **What is copied** stands in a `CodeBlock` (`console/shared/project-setup`), one dark pane in both
  themes, its lines wrapped so that what is copied is what is seen. `CopyButton`
  (`console/shared/copy-text`) is the way to copy anything: its icon turns into a check, "Copied" is
  said to a screen reader, and only a browser that refuses gets a toast.

### Prose — `@/components/shared/prose`

Text a model or a person wrote never shows raw markdown. `Prose` renders paragraphs, headings (as
bold lines: the page owns its outline), nested and task lists, fences, quotes, tables, `code`,
**bold**, *emphasis* and links. `CodeText` does one line (titles, table cells) and reads only `code`
and **bold**, so it can sit inside a link. A mark nobody closed stays as it was written.

Pass the text as it came: it is treated as a stranger's. HTML in it stays text, an image is a link
to it and never loads, and only `http(s)` and `mailto:` targets are links; any other is shown.

### Keys — `@/components/shared/kbd`

`Shortcut keys={['mod', 'k']}` (`mod` = ⌘ / Ctrl; not drawn where a finger does the pointing),
`isCombo(event, 'mod+k')`, `keyLabel`. `ButtonKey name="e"` draws a key at the end of the button or
link it presses, not under a finger; the control itself carries `aria-keyshortcuts`, so its name
stays its words. Global keys are handled by the shell: ⌘K, `?`, `[`, `z`, `g` + key. Page keys use
`usePageKeydown` from `components/console/shared/page-keys`: it stands down while typing, with a
modifier held, inside a menu or dialog, and for the key after `g`. A key that opens a menu presses
its button (`useKeyedMenus`), so the first choice is marked and `Enter` takes it; where that button
is scrolled away, the menu shows at the edge of the window. Every other menu stays beside its
button, or a slow press would pick from it. Held down, only the keys that walk go on (`j`, `k`, the
arrows, `o` and `n`): an action happens once a press, or it would take every item that moves up
next. The same goes for `Enter` on whatever has the focus (`useHeldEnter`).

Speech input can press a letter by accident, so whoever speaks to their computer turns the single
keys off in Settings → Account, which sets `data-single-keys="off"` on `<html>`
(`@/shared/single-keys`). `useDocumentKeydown` then hears no letter or sign without ⌘ or Ctrl, so no
handler asks. `Shortcut` and `ButtonKey` draw none, and `ShortcutButton` leaves them out of
`aria-keyshortcuts`. ⌘K, `Enter`, Space, `Esc` and the arrows go on. A list that reads its keys
through React asks `isSilenced(event)` itself. An entry of the sheet names under `otherwise` what
does the same then: the arrows for `j` and `k`. Other tabs follow, and where the browser refuses
storage the choice holds for this visit.

### One of each

Before writing one of these, take the one there is. `console/shared` is
`apps/studio/src/components/console/shared`, `@/shared` is `apps/studio/src/shared`.

| For | Use |
| --- | --- |
| What waits, what was decided, who is signed in, the members, the organizations | `useConsoleItems`, `useDoneItems`, `useTriageRecords`, `useViewer`, `useMembers`, `useOrganizations` of `console/shared/console-data`: every list and every count reads these |
| What the scope covers | `useConsoleScope`, `isInScope`, `scopeReachOf` of `console/shared/console-scope` |
| What an address asks for | the parsers of `console/shared/console-routing` |
| Resolving, archiving, snoozing an issue | `useIssueLifecycle` (`console/shared/issue-lifecycle`), which shows it at once and takes it back, and the menus of `console/shared/issue-ui` |
| Assigning | `AssignMenu` (`console/shared/assign-menu`): you first, then the other members |
| The thread beside a thing | `ItemActivity` (`console/shared/item-activity`) |
| A log pattern | `PatternText`, `PatternSamples` (`console/shared/log-pattern`) |
| A commit, the suspects of an issue, the line that reports a deploy | `CommitRow`, `SuspectCommits`, `DeploySnippet` (`console/shared/release-ui`) |
| The rest of a long group, opened in place | `firstShown`, `ShowMore` (`console/shared/show-more`) |
| The theme, and leaving | `ThemeChoice` (`console/shared/theme-choice`), `signOutOrSay` (`console/shared/sign-out`) |
| Copying | `CopyButton` (`console/shared/copy-text`); where the button is another, `copyText` (`@/shared/clipboard`), which answers whether it worked |
| Money, a few of many names | `formatCost` (`@/shared/format-cost`), `formatNames` (`@/shared/format-names`): "acme, beta, and 38 more" |
| Typed words over a list that is loaded | `matchOf` (`@/shared/text-match`) |
| Something this browser remembers | `readStoredList`, `keepStoredList` (`@/shared/stored-list`) |
| More than an endpoint takes at a time | `inBatches` (`@/shared/batches`) |

## Page anatomy

- **List page**: `Page` → `TopbarMeta` (the count) and `TopbarActions` (the primary action) →
  `Toolbar` (scope, tabs, filters, then search, sort and range) → `DataList` edge to edge →
  `DataListFooter`. No title, no description: the top bar has the name. The total stands there or on
  the tabs that divide the list, never on both, and is of what the toolbar lets through: a search
  that finds nothing has no "14" above it, and a tab says how many of its own match. The sidebar
  counts only what waits for a person, so its number may be the smaller one. Loading:
  `DataListSkeleton`. Empty: `EmptyState` with the next step. Filtered to nothing: `NoMatches`,
  never the setup prompt.
- **The main action** of a page that makes things is its one filled button, in the top bar:
  `NewLabel` of `console/console-topbar`, "+ New rule". The page or dialog it opens is called "New
  rule" too, and what sends it is a verb ("Create rule"). An empty page has no such button, because
  its one action says the same as a sentence would: "Set up a project", "Create a rule", "Add a
  destination". What cannot exist before an organization does shows `ConnectGithub`
  (`console/shared/connect-github`), which says what the worker lacks while there is no App to
  install. Where what the App can see is listed, `SyncNow` (`console/shared/github-sync`) beside it
  asks GitHub again.
- **A page the scope narrows** has the `ScopePicker` first in its toolbar and its content inside a
  `ScopeGate` (`console/shared/scope-gate`), which answers for a scope that covers no project with
  `NoProjectInScope` and the `reason` you give it. Issues asks `scopeReachOf` itself, because rows
  it has stay up whatever else did not load. With nothing to filter yet, `ScopeOnlyToolbar` leaves
  just the scope, and `EmptyInScope` says what is missing in it, offers every repository with
  `ShowAllRepositories` and says when the address names what is not there (`ScopeNotFound`). The
  organization picked in the sidebar is a scope like any other (`useConsoleScope`): with only that
  on, the same button leads to all organizations. A page about what is a whole organization's
  (Repositories, Integrations, Saved queries) has no picker: it asks `useOrganizationScope` and
  hands that `scope` to `EmptyInScope`, or its way out would leave a repository the page never
  looked at.
- **What is new starts in the place in view**: `startingOrganization` answers whose it is, for a
  note, a rule and a destination alike, and a new rule already watches the project or repository
  that is on. Where the place has no owner it is the first organization's. Where it is somebody
  else's nothing new is offered, and a link to a new rule says whose it would be.
- **Detail page**: top bar crumbs lead back; `PageHeader` with the entity's ring as `lead`, its name
  as the `h1`, under it the answer to what someone came for, in the ink of the text (an explanation
  is muted), mono id in `meta`, actions on the right (or `TopbarActions` for secondary ones) →
  `PAGE_COLUMNS`: evidence left (`Section`s, code in dark panes), context right in `Section`s of its
  own (`KeyValueList`, activity). On a phone the context follows the evidence. A section with
  nothing in it is one quiet sentence beside the others', not a heading over an empty space.
- **Settings page**: `SettingsSection`s of `console/shared/settings-ui`, 48px apart: a heading, one
  line, hairline rows, no box and no second title. The page of a project is one too. The way to undo
  it all comes last, its button `variant="destructive"`. Instance and account settings live under
  `/console/settings/<tab>` (`components/console/settings`): a 220px rail (`SETTINGS_NAV` in
  `shared/console-data`; a scrolling tab row below `md`) beside a `SettingsPage`. Things in a
  section (keys, members, organizations) are `SettingsRow`s in a `SettingsRows`: a face or a
  `SettingsRowRing`, name over its evidence, controls right, a line over the first and none under
  the last. What is wrong comes first, and the rest waits until that is known (`InstanceProblems`),
  then what people change, then what they only read; each part loads and fails on its own
  (`Unanswered` names who is silent). A setting is a `SettingField`: label left, control on one
  256px column, and under it `ValueOrigin`, which says whether the value was set here, comes from an
  env variable (by name) or is the default; an inherited value is grey, one set here is not. Rows
  few people need go in a `Fold` whose summary says what is inside. Forms validate inline with the
  domain's zod schema (`formError`), the error under the field in `text-severity-error-ink`;
  `SaveBar` appears with the first change under what it saves, Escape reverts the field, and a save
  that deletes something says so first. States are a ring with its words (`StateText`). Safe writes
  are optimistic (rename, revoke) and roll back with a toast; every save toasts; what reaches other
  people or cannot be undone asks first. Rail entries that live elsewhere (Projects, Alert
  destinations) carry an arrow. Secrets are shown once in a dialog with copy and a "won't be shown
  again" line.
- **Triage (split)**: `SplitView` with a dense list left and the detail right; `j/k` move, `e`/`s`
  act, the URL (`?sel=`) owns the selection.

## Pages

What each page answers, and what it does that the rules above do not say.

### Overview (`/console/overview`, the console's landing page)

`components/console/overview`, the reference page for this file.

- **Hero**: one sentence from real state (`headlineOf`: "3 things need you.", "Nothing needs you.")
  and what they are (`breakdownOf`). When a list it counts did not answer, the sentence says so ("At
  least 13 things need you.") and a line under it names the list (`gapsOf`, `noteOf`): zero is only
  said when everything was read. The mouse beside it is the only one in chrome: it is glad when the
  count is zero and worried while an alert fires (`expressionOf`). Scope sits on the right; the
  number beside a repository is what needs someone there (`inboxItems`), so it holds once picked.
- **Loudest first**: up to six of those things, the loudest kind first and the newest within it,
  from the lists the inbox reads, so both count the same. A row says why, then where, in the words
  the inbox and the bell use (`reasonAndPlace`): "Came back in checkout@4.12.1 · 19 events ·
  jobs-worker". Nothing to show, no section.
- **The timeline**: errors, deploys, reviews and alerts as four lanes on one set of columns, so a
  spike sits right above the deploy that caused it. Each lane's label carries its totals and links
  to its page; the range (`?range=`) changes the heading it sits beside. An error bar is grey, and
  red from its foot up for the part that was new or came back there and is still open. In the other
  lanes a diamond is a deploy and a dot a review or an alert, bigger for more, and a ring is what
  still needs someone, the same ring the inbox draws. Days start on a guide. Hover, a tap or ←→ on
  the axis reads one column out. The worker buckets everything (`GET /v1/overview`, `offset` lines
  days up with the reader's midnight); alert firings come from studio, the same that Activity lists
  for the scope (`firingsIn`), and drop into the same buckets (`timelineOf`).
- **Activity**: people carry their face, Whiskers the ring of what it did. It follows the scope too.
  What an entry is about has its name and its page, a pull request by its title and a log pattern by
  what it says (`subjectOf`), never by an id. With the worker silent and nothing to list it leaves,
  as "nothing yet" would be a guess.
- **Setup**: the way from an empty instance to an alert that arrives (`setupStepsOf` in
  `console/shared/setup-checklist`). A step is done when the thing works, not when a row exists, and
  an open one says what stands in its way: the worker's missing variable, a key, a failed review.
  The chip in the top bar (`SetupChip`) stays until every step is done or someone hides it. Until a
  review finished or an app was heard from the steps are the whole page, around an `EnsoGauge`.
  In somebody else's organization the alert steps are not checked, and offer nothing to do.

### Issues (`/console/issues`, `/console/regressions`)

`components/console/issues`. A regression is a state of an issue, not a page design: both routes are
`IssueListPage`, and Regressions is the one without the status tabs.

- **Row**: the ring; what broke over where, its project, and what it waits for or when it came back
  (`stateNote`); then the 14-day trend, events, users, last and first seen, and who has it. As the
  list narrows the trend goes first, then first seen, and under 672px the row folds: where it was
  raised then makes room for the note. A trend has its level's color only for an issue that came
  back or is spiking, and `–` under Users means no event named one. An error that said nothing is an
  "Unknown event", in its alert too.
- **Filters** are the address (`parseIssueSearch`; a default is left out). A saved query keeps that
  address, so opening one brings every filter back. An environment or a release picks which issues
  are listed; their numbers stay those of the whole issue, and the end of the list says so. A
  release keeps its full name in the title and in the menu wherever short names would match.
- **Picking**: a box on hover, `x` on the row at hand, shift for a range, Select in the top bar
  where nothing hovers. The bar offers what the picked issues can still take (Reopen among it),
  works on any number of them, and the toast counts what failed: that is picked again for the next
  try, unless somebody has pressed something since. The bar keeps its place under a hand, and a toast
  stands over it. It picks the whole list, or the first thousand of a longer one.

### One issue (`/console/issues/$issueId`, and the inbox's pane)

`components/console/issue-detail`: the decision, then the evidence, with what surrounds it beside
it.

- **Header**: what broke, what caused it when the title only wraps that (a press goes to its stack),
  where in our code, and one sentence with whether it still happens and since which release. No
  badges: the ring and that sentence have said it. Resolve, archive, snooze and assign have keys,
  drawn on their buttons (`ButtonKey`). Delete issue has none, and only the page offers it: last in
  the menu beside Resolve, or Reopen. Its question asks for no title to be typed: that is long, no
  name, and maybe the very words that have to go.
- **Timeline**: events over the releases they were first seen in, read out like the overview's. A
  diamond is a release it was first seen in, a ring where it was resolved or came back, and the
  level's color marks where it began or came back.
- **Event**: the newest one, held by its id so that another arriving does not replace what someone
  is reading. `o` and `n` step, the picker reaches every stored event, `?event=` is the address of
  one. An event that came in long after it happened, as from a phone without a connection, says when
  that was.
- **Stack trace**: every error of the chain in one dark pane, each with its own frames. The first of
  our frames is open with its source; library frames, and those a cause shares with the error above
  it, are folded. Then breadcrumbs ending in the error, logs of the same trace, the request, and
  everything else the SDK sent. What it did not send is named once, at the end. An event can be
  huge: breadcrumbs and logs show the ones nearest the error, a deep stack its first frames of ours,
  a long group its first values, and `ShowMore` or `LongText` opens the rest in place. Nothing is
  cut without a way to read it, and no box scrolls inside the page.
- **Rail**: the commits that may have caused it, the thread with what the team decided, then how the
  recent events spread: what differs between them first (a release, an environment, a tag, each with
  its shares), then what was the same every time.
- A 404, a read that failed and one on its way are three different pages; the first also takes the
  place of an issue that is deleted while it is open. A part that failed says so in a `LoadNote`
  beside the parts that did not.

### Inbox (`/console/triage/$bucket`)

`components/console/triage`: the list on the left, what is open in full on the right. The page
people leave open all day, so it holds only what waits for a person, once each, and says why in
words.

- **What waits** (`isWaiting`, `shared/console-data`; the sidebar, the bell and the overview go by
  the same items): an issue that is new, came back from resolved or from the archive, or is spiking
  (the worker decides, `attention=true`, whatever its age or rank; one with several of those marks
  speaks with one, everywhere: `loudestBadge`); a pull request that needs a person (`needsYou` in
  `code-review/shared/review-model`, the band of the Pull requests page); a log pattern written in
  the last hour, unless it repeats the message of an issue: then it is on that issue's line ("14 log
  lines") and put away with it; a firing alert. Assigned and Snoozed ask for their issues by id, and
  by name for the pull requests a cut list of open ones left out, so nothing is too old or too far
  down for them. A log pattern falls silent and a spike ends without an event that says so, so what
  the worker judges by the clock is read again every five minutes while the tab is in front
  (`CLOCK_REFRESH_MS`). What was snoozed is back once its time is over, whether something happened
  or not, and until then it is under Snoozed.
- **Row**: the ring, the title, why and where (`rowLine`), who has it, the age, under Today /
  Yesterday / This week / Earlier, the bands of the alert activity too (`groupByDay`). A row that
  was dealt with folds away in place (`useLeavingRows`). What is open stays open when something
  newer arrives above it, and also when its own row leaves by itself: an alert that calmed down, a
  pull request somebody merged, one whose snooze is over, one a teammate put away, moved back or
  took over. Once its reader dealt with it the one in its place opens (`nextSelection`,
  `followEntry`; `?sel=` follows), also when that was done on the item's own page and Back leads
  here (`anchorLeft`). Correcting an address starts no view transition of its own. A list shows a
  decision a moment before studio says whose it was, and nobody is ever named for a muted rule or
  for a change of hands: it was the reader if this tab is writing it (`isBeingWritten`) or comes
  back from the item's page, and otherwise somebody else. An address that names an item without a
  row, the link of a teammate or yesterday's tab, says so in a toast (`notHereNote`): the item that
  opens instead is another one.
- **Toolbar**: the kinds are tabs with their counts, **Show done** (`?done=1`) lists what was
  decided in the last seven days, the last decision first, by whom, and with "Move back". The count
  and the title are the top bar's. With nothing in the list only **Show done** stays, and the scope
  if one is on: nothing has no kinds.
- **Pane** (`triage-detail`): the issue's and the review's own panes; the head, the alert, the log
  pattern, the thread and the decisions of the last two are the inbox's. Studio keeps those as it
  does an issue's (`historyOf`), so the thread says who was done with it. A decision is a button
  with its key: `e` resolves, marks done, mutes or moves back, `s` snoozes or ends the snooze, `i`
  assigns. `enter` opens the item's page and is drawn on the link that does the same. `j` / `k` walk
  the list from anywhere. All of them go by what the pane shows, also once a teammate put it away
  and its row is gone: the next `j` opens the one in its place. A pull request that was merged or
  closed has nothing left to decide, also while it is still open here: its review says so before the
  list does (`useItemNow`). Nor has an alert whose rule somebody muted: its page arms it again. One
  of somebody else's organization has neither the buttons nor their keys: studio takes decisions
  about it from its members alone. Until it is known whether the reader is one, the buttons are
  there and `inert`, so nothing moves, and neither a key nor the activity asks studio. A decision
  that is refused at once opens its item again, of whatever kind, and the keyboard's ring goes back
  along with it: the next press is about the same one (`refusedEntry`). A refusal that takes longer
  than a second (`AT_ONCE_MS`), or finds that they pressed something since (`useUntouched`), moves
  nobody, for by then they are at the next one: the toast names the item, and its row is back.
- **Not all there is**: what is known is shown, what is not is said. The rows come in together, once
  every list has answered (`useIsRevealed`, 1.2s at most): one that came first would be pushed from
  under a tap by the next. A list that failed is named above the rows with a retry (`gaps`), and
  until everything a count leans on has answered (`countSources`) there is no count here nor in the
  sidebar (`navCountsOf`), and both say the same number. Issues past the first page are counted by
  the worker and loaded from the footer (`beyond`); those that came back are asked for by
  themselves, so that new ones never hide them. A list that cannot say how much it left out makes
  every count of it the least it can be, "143+", and says so in a sentence (`cutNote`).
- **Empty**: the inbox gets the one sleeping mouse of its page and what came in since yesterday,
  from the worker's own totals. Where nothing ever arrived it leads to the setup steps instead,
  without a toolbar, and until that is known the page is still loading (`settledOf`). An empty tab,
  no match, a scope without a project and a list that failed are other answers (`TriageEmpty`).

### Alerts (`/console/alerts`) and Integrations (`/console/integrations`)

- **Alerts are three pages**, one tab each: Rules, Activity (what fired, and whether it arrived) and
  Destinations.
- **A rule is a sentence** (`ruleSentence`, `RuleSentence`): "When **a new issue** appears in
  **production**, tell **#ops**". Its own choices are ink, the words every rule shares are muted,
  and whatever it still lacks is amber. It is the row in the list and the `h1` of the editor, where
  it rewrites itself as the clauses below it (when, only if, then) change. Of more than twenty
  projects the editor offers the first by name with those of the rule, and a field that finds the
  others (`PROJECTS_OFFERED`). Under a rule or an alert its name wraps even inside a long word.
- **A rule is tried before it is saved** (`rule-preview`): beside the clauses stands how often it
  would have fired in the last seven days, day by day, and the last things it would have fired for.
  A count no project can reach is said under the numbers while they are typed, with the way to the
  limit (`unreachableReason`). It stops no save, because the limit can be raised later.
- **An environment nobody reports** is a fact about the rule, not a mistake: under the field, in the
  list and with the project it reads "No stored event came from production, only from prod."
  (`console/alerts/shared/rule-environment`), and it goes with the first event from there. Nothing
  is said while that is not known of every project the rule watches, or before an app among them
  reported: the console's own test event is no word from one.
- **An alert says whether it arrived**: who has it, then every service that did not take it, in that
  service's own words, and Send again only while someone still has not got it.
- **The scope narrows all three pages**: Rules has what watches the place, Activity what was sent
  about it, Destinations who hears of it, and the tabs count the same. A rule watches the projects
  it names or all of its organization's (`isInScope` with `alert`). A link to one rule, or to its
  alerts, opens it whatever is picked, and a new rule for a project is its owner's. Whose the place
  is comes before any filter and before the first step (`firstRun` of `EmptyInScope`), which a page
  offers while nobody has any.
- **Integrations is a map**, what comes in and what goes out: one line of real state each and the
  page that manages it. Nothing is managed there, so it never needs a second copy of a list. With an
  organization picked every line is about that one, and what it lacks is its own first step. Before
  there is any, what belongs to one names GitHub and offers no step. What keeps the worker from
  GitHub is the state of the GitHub line. With somebody else's organization picked that line and the
  destinations say whose they are; projects and services show, and the keys are the reader's own.

### Releases (`/console/releases`, `/console/releases/$version`)

One row per version, newest first, with where it runs now, what it broke and how it is going since.
The ring answers "did it break something" and goes grey once nothing runs the version any more.
Search, "With open issues" and environments live in the address; a longer list says how many are
shown of how many and loads the rest in place. An environment picks releases, and their numbers stay
whole, as on Issues. The page of one release: what it did to the issues (broke, brought back, fixed;
what it did not do is one line), then its commits, then its deploys, with its events and where it
came from in the rail. A commit is the same row here and beside an issue (`CommitRow`): who, what,
its sha at every width, from which pull request, what Whiskers said about it, which leads to the
review, and why it is a suspect.

### Projects (`/console/projects`, `/$projectId`, `/$projectId/setup`)

The list answers "is it alive": receiving (something in the last 24 hours), quiet, or nothing yet,
and when each kind of thing last came. The page of one project goes from the answer to the danger:
what arrives, the DSN, name and repository, client keys, deploys, delete. `#keys` and `#deploys`
land on their sections. When a limit turned something away today, that stands under what arrives, in
requests, because nobody read what was in them, and with the way to the limit. One that sends logs
and traces and never an error works: nothing waits for its first event, and its setup opens on the
OpenTelemetry steps. A project that is gone and a project that could not be read are two screens
(`ProjectGate`).

Setup is one column around one dark pane (`console/shared/project-setup`: `ProjectGuide`, also on an
empty issue list as `ProjectInstallPanel`): pick a platform, copy the steps, and the ring at the
foot of the pane turns until the first event closes it. A step's lines wrap, so what is copied is
what is seen. The console's own test event closes the ring for whoever sent it and never counts as
the app: it proves the way in. An error of the app says which environment it came from, and when the
project's rules all wait for another one, that too, with one press that has its own rule watch any
(`useQuietRules`). The way out has its own end of the page, **When it breaks** (`ProjectAlerts`,
from `console/alerts`): the rules an error of this project can set off, each as its sentence with
whose it is, where more than one organization has one, and what became of its last alert under it,
and everyone they tell with Send test beside them. A rule with nobody to tell gets its first
destination right there, and that one is sent a test message at once. The steps were run against the
SDKs of December 2026. When an SDK changes, change `guide-*.ts` and run it.

### Saved queries (`/console/saved-queries`)

A query is an address with a name: every filter the page keeps in its URL, opened again as it was
left. It is called a query wherever someone reads it ("Save query", "Update query"), as in the
sidebar. `console/shared/saved-view` is the one way to save, update and share one from a list page.
Shared ones belong to an organization and say whose they are; only their owner changes them. With an
organization picked, what is shared with another one is left out; what the reader kept to themselves
never is.

### Outside the console

- **Sign-in** (`/sign-in`, `components/auth/sign-in`) is light in both themes. The box
  with the logo, the headline and the one button (`GithubSignIn`) stands in a wall of mice reviewing
  pushes (`MouseCrowd`, a canvas): they read a snippet, ring its bug, and are glad once the next push
  fixes it. They look at the pointer and at the button, smile while GitHub opens and worry when a
  sign-in fails. With reduced motion the wall is one still picture; in a hidden tab it stops. What
  went wrong is said under the button, with a broken ring. Whose session ended while they worked
  reads that there too. A new snippet goes into `SNIPPETS`: three lines of 30 characters at most,
  also once fixed (`values.test.ts`).
- **The door** (`ConsoleAccess`, `components/auth/console-access`) opens the console for a member.
  Until it knows, only the shell's empty frame is drawn and nothing asks for data. A studio that
  does not answer throws nobody out who was in.
- **No access** (`NoAccessPage`) says who is signed in and what they can do, nearest first
  (`WaysIn`): send a member the link, install the App, use another account. "Check again" asks
  GitHub anew.
- **`StandaloneFrame`** (`components/core/standalone`) is the canvas and the panel without the
  navigation, for all of these but sign-in, for an address outside `/console` that nothing answers
  and for an app that failed. `StandaloneHeading` puts the mouse beside the sentence and names the
  tab after it.

## Code review

`components/console/code-review/` owns the Code review group. Whiskers reviews in a loop: it reads a
push, an agent or a person fixes what it raised, it reads the next one, until nothing holds the
merge or a person has to decide. Every page of the group answers for that loop, in the same words.

### The loop

- **Where it stands** is pure logic in `shared/review-model`: `listedFacts` tells it from a row of
  the list, `threadFacts` from a pull request with all its reviews, and both end in `LoopFacts`. The
  review it is told from is picked by the rule the worker makes its bands with (`standingReview`),
  so the list and the page never disagree.
- **What holds a merge** is a critical or high finding, or a file no model read. The rest are
  suggestions: a line each until one is opened, and never part of what has to reach zero.
- **Words**: `loopSentence` says where it stands and who moves next ("Round 2 of 5. Two findings
  left; Whiskers reads the next push on its own."), `loopWords` the same for a row, without what the
  ring and the band have said. A verdict is **Ready to merge**, **Needs changes**, **Blocked** or
  **Needs a person**, under these names also on GitHub, to an agent, in an alert and in its rule
  (`LOOP_HEADLINE` in the worker; `src/worker-words.test.ts` holds the two together). Blocked is a
  pull request with a critical finding, so a count of reviews says how many "needed changes". A push
  in line reads **Queued**. One that was replaced, closed or paused before anybody read it reads
  **Not reviewed**, in grey, with the reason on its page: it is no failure and no verdict, so the
  inbox and the overview go by the one before it. A pull request is written `web#7`, with its owner
  where that is needed; its author is a login, and one that came without a title is "Pull request
  #7" (`pullTitle`).
- **Rings**: `loopRing` is a pull request, its arc what is settled of all that held the merge. It is
  grey while the loop looks after itself, amber once it takes a person, red for a critical finding.
  `roundRing` is one push: only the one the pull request stands on has a color, the others are
  history. `findingRing` is one finding, in the color of its severity while it is open. What a
  review did stays in GitHub's words (`reviewRing`: Approved, Changes requested, Commented):
  Activity and the commits of a release tell the past, not where a pull request stands.
- **A finding is open, fixed, answered or not raised again**, told as of the push on screen and
  never stored (`findingsAsOf`). The worker names what a push fixed or withdrew
  (`fixedSinceLastRound`, `withdrawnSinceLastRound`) and carries an open blocker from push to push:
  one the next push neither has nor names was answered by a person. One answered on GitHub once its
  review was done, or while the next push was read, comes in a list of its own (`answered`), with how
  and by whom: it counts for the round that raised it and for the gauge, and never as open. For the
  rest, a complete full read vouches for what it no longer reports. A delta, a partial read or the
  few files that are read again after a rebase or a merge do not (`outdated`), and it may still
  stand. The page does not call that outdated, which on GitHub means that the lines changed.
  Dismissed in the console, under this title or one of another round (`dismissedAs`), is answered,
  unless a push had fixed it, and can be brought back. Two are the same by `fingerprint`; only
  without one do the file and the title decide.
- **Whiskers never pushes and never merges on its own**. `fixHint` and `MERGE_HINT`
  (`console/shared/console-ui`) say so, and no page has words of its own for it.
- **Before the first review** a page says which step is missing (`shared/nothing-reviewed`): connect
  GitHub, choose repositories, give Whiskers the variable or the key it lacks (`reviewHurdleOf`, in
  the words of the setup), or open a pull request in one of those that are on.
- **A row names its repository** (`repositoryLabels` in `shared/repository-scope`), with the owner
  where the list has several, or a fork would read like the original. Once the scope has said it, no
  row does. Where nothing else says that a name is a repository (beside a project, a service or a
  note) it is written in full, `owner/name`.

### Pull requests (`/console/pull-requests`)

- **Tabs** are the states, with the worker's totals. `state`, `q` and `mine` are the address; the
  worker looks, so a search reaches every pull request and not only those on screen.
- **Open comes in bands**, by what each waits for: Needs you, In the loop, Ready to merge, Not
  reviewed. They come from the worker; one too old to send them leaves a list without headers.
- **Row**: the ring, the title, where and whose (`PullRequestPlace`, all of it over several lines
  where the row folds); then what is left in words, a small grey ring for each of the last five
  rounds, the age. The repository goes once the scope has said it. An open row says "Reviews paused"
  where nobody will read its next push. A layer of a stack says which one it is ("Layer 3 of stack
  #119", `stackWords`), never of how many: more are put on top. One nobody ever reviewed has no page
  here: it says "On GitHub ↗", where the row leads.
- One that moved while the page was open plays `animate-highlight` once (`useArrivals`).
- "Mine" goes by the GitHub login kept at sign-in, so it holds while GitHub is away.

### One pull request (`/console/reviews/$reviewId`, and the inbox's pane)

The id can be that of any of its reviews. The header is about now, what is under it is as of that
push, and a line between them says so and leads to the newest (`OlderReviewNote`).

- **Header**: the gauge, the title, the sentence, which pull request it is. The gauge says how much
  is settled of what held the merge and closes with the verdict; while nothing ever held it, the
  plain ring stands in its place. At most one button is filled, the step somebody should take: Merge
  on GitHub once it is ready, Run again after a review that failed. One that failed over a key, a
  model or the App also has the way to where that is set. A layer of a stack names the pull requests
  below and above it, one press away (`StackPlace`).
- **To fix**: by file under its whole path, the worst first. A finding says why it is one, shows the
  lines, what it is done when, and the suggestion, all without a press; Dismiss and its thread on
  GitHub are beside its title, the first for the members of its organization alone. A decision takes
  its finding away and moves nothing else. On an older push the heading is "Open after this push",
  after a merge "Left open", and neither says how to fix it. **Suggestions** and the **Earlier
  findings** follow as rows that open in place. The arrow keys walk each of the three. Nothing is
  said to be open before the console knows what was dismissed. While the newest push was not read to
  its end, what is open says once which review it is of (`basisNote`), and so does "No finding is
  open".
- **Before you merge** comes first once it is ready: what the change does, where findings kept
  landing, what was settled without a check and by whom, what the review went without, of a layer
  that the open ones below it are merged too, and who merges here.
- **Files no model read** are said in the sentence and named in the rail, and lead the page once
  they are all that is left. Who reads them now is said once: by the sentence when nothing else is
  left to fix, else where they are named. Under those no review can read stands what gets the pull
  request past them (`ListHint`). An older push names its own, in the rail alone, and asks nothing.
- **Rail**: the rounds, newest first, each with what it fixed, withdrew, raised and left unread, and
  each a link to the page as it was then. A commit has one line per time it was read, so a review
  that was dropped for a later one of the same commit has none. After a rebase or a merge it says
  "same change", or how many files were read again, which the summary of its review tells
  (`filesReadAgain`). Then what the change does, the team notes the review went by and those that
  did not fit, and which model read it, for how long and for how much.
- The inbox shows `review-pane`: the same sentence, unread files and findings under the same
  headings, six findings each, and the button for what the sentence asks. The state is in the ring
  of its head, so under it only the gauge is drawn.
- A path is shown whole (`FilePath isWhole` of `console/shared/file-path`) and ends its lines after a
  folder, or loses folders from its middle; never the name of the file. A folder or a pattern alone
  is a `PathText`.

### Repositories (`/console/repositories`)

What Whiskers may do in each: whether it reviews, what it does with a push of docs alone, which
files it does not review, and who merges. The switches carry their state in words ("Paused", "Read
too", "Agents too"), beside the last review. All of them are listed, by owner, the last pushed
first; a switch that is flipped moves no row, is written at once, and its toast takes it back. What
counts as docs and what is not reviewed are edited alike (`PathList`), under their row, a pattern on
each line, and checked with the schema studio saves them with (`RepositoryWatchSchema`). One that
somebody else changed while it was edited is not replaced unread: the first Save says what it holds
now. Undo takes a list back only as long as nobody else has changed it since. An empty
list says "none" and opens as a full one does; a long pattern loses folders in its middle, never its
end. Under 1,024px a row says its settings in one line and opens them in a sheet. The scope narrows
nothing here, so there is no `ScopePicker`. Why there is no repository is known from the
organizations: while those are unread, the page did not load. The tabs and every other page name the
switch as its row does: reviews are on, or paused. "Watched" is a word of the code alone.

### Codebase map (`/console/codebase-map`)

Where findings land, by directory, over the last 90 days: one tick is one finding, the worst first.
The directory with the most that held a merge leads, among equals one with a critical finding.
Critical and high share a color, so the height of a tick says the severity too. Every row is on one
scale, that of the busiest directory in the scope, whatever the filter hides: a longer row is more
findings. One that came back on every push counts once. A row opens in place to the pull requests
behind its number, those with something open first. Owners come from CODEOWNERS when the worker has
read it, and the list never waits for them: a search that finds nothing before that says they are
missing.

### Memory (`/console/memory`)

What Whiskers knows about the code, grouped by what a note does to a review: rules, what not to
flag, lessons, context, preferences. The kinds are words, not severity colors: a rule is not an
error. A note says where it applies, who wrote it or which pull request taught it, and how often a
review read it. A path that was entered twice is kept once. The tabs (In use, Retired, Activity)
stay when the last note goes, so Undo is always reachable. A note that came from an ignored finding
takes that finding along, and the toast says so: "Note deleted. The finding it came from is open
again."

## Telemetry

`components/console/telemetry/` owns the Telemetry group. The whole search of a page is its URL, so
anything elsewhere links to exactly what it counted (`logPatternSearch`, a service's requests,
failures and lines). A pattern without a word to search for leads to the lines of its service, and
says so.

- `/console/live-logs` — lines by the time they were written, newest first, also while live. The
  chart's key is the level filter. A click on an attribute narrows to it; a row's text can be
  selected, and several rows are copied as a line each (`copyRows`). `?view=patterns` groups lines
  that differ only in ids and numbers.
- `/console/traces` — pages of whole traces; the count, the failures, p50 and p95 above them are of
  the whole window. With a service picked the failures are those in it and the durations stay those
  of whole traces, unlike on Services, and both say so. Durations share one scale with a rule at
  p95.
- `/console/traces/$traceId` — one axis over a tree: firm where a span worked, pale where it waited
  for the spans under it. Repeated calls are one line, failures never are. The details stand beside
  the tree and open inside it where there is no room.
- `/console/services` — every service on the same scales, so the table is its own readout.

Shared by all four, in `telemetry/shared`:

- **`range-picker`, `telemetry-time`**: `range` up to the retention, or `from`/`to`. A fixed window
  does not move: "Paused".
- **`time-chart`**: `TimeChart` gives its lanes one set of columns and one cursor. Pointing, a tap
  or ←→ reads a column, dragging or Enter makes it the window, and `describe` says the numbers to a
  screen reader. A tapped column stays until the next press beside the plots. Where one outlier
  would flatten the rest the scale is cut, and says so. Where nothing was counted there is no chart,
  and until that answers what is asked now it keeps its place over the list (`isUncounted`).
- **`window-status`**: "Live" as `LiveStatus` says it for a window that slides, "Paused" for an
  exact one.
- **`quiet-window`**: "Quiet is not empty" under *Empty, loading and error*.

## Empty, loading and error

1. Every query-backed surface has three states: skeleton while the first answer is pending,
   `EmptyState` when the source has nothing, `ErrorState` when it failed. No spinners for content (a
   `Spinner` is only for in-flight buttons).
2. Never invent data. An empty database must render every page sensibly: say what will appear and
   the one action that makes it appear (connect GitHub, set up a project, send a test event).
3. Unknown is never zero. A query's `undefined` is not an empty list, and a number counted from
   several lists says when one of them is missing, slow or old. `countSources` names what a count of
   inbox items needs, `unansweredOf(useConsoleItems(scope).sources, names)` what is missing from it
   and `cutNote` what a list that did answer left out; `useSources` does the same for your own
   queries. A tab with a count reads "In use" while that loads or after it failed, and "In use 0"
   once it is known that there is none. Gone, unreadable and empty are three answers. A page asks
   `useIsGone` (`console/shared/failed-reads`) for the first, which stands while the read is asked
   again; `failRead` (`@/shared/fail-read`) seeds the second in a page test, on top of `seedConsole`
   (`console/shared/console-fixtures`), which answers every list. A scope that covers no project is
   a fourth, and comes before any filter: `NoProjectInScope` (`console/shared/scope-empty`) names
   the repository or organization without one and leads out of it. A deleted project, and a
   repository or organization that is not connected here (renamed, removed, mistyped), is a fifth:
   `ScopeNotFound`, never "Nothing needs you in …". A repository can have reviews before it was
   synced, so `useIsScopeUnknown` is asked only where nothing was found. What belongs to an
   organization the reader is not in (its rules, destinations, repositories, notes and shared
   queries) is a sixth: studio shows it to that organization's members alone, so an empty list says
   nothing. A page of such things hands `EmptyInScope` its `subject`, which then says whose they are
   (`OwnedElsewhere`) and offers no first step; a count next to it asks `useForeignOwner` and stays
   blank, as it does until that is known. Where the organizations did not load, what was read stays
   on screen beside the retry, and comments and saved rules can still be written.
4. Skeletons mirror the real layout (row height, column widths, column labels) so nothing jumps.
   `DataListSkeleton` takes the `density` of the rows it stands in for, and `hasLead={false}` where
   they start with words; `PageHeaderSkeleton` leaves out what its header has not. What is there
   anyway is there from the start: the page's `h1`, its tabs and its main action, disabled while it
   needs data. What would push the rest down or change its first sentence is awaited, for 1.2s at
   most, and a page that came in never goes back to its skeleton (`useIsRevealed`,
   `console/shared/reveal`).
5. Quiet is not empty. A window without data from a source that has reported says when it was last
   heard and offers a longer one; the set-up prompt is for a source that never sent anything.
6. One outage is one message with one "Try again", which retries everything on the page that failed
   (`useRetryFailed` in `console/shared/failed-reads`). A browser without a network is one too:
   requests fail at once instead of waiting for it in silence. Only the outage watch asks again by
   itself: the GitHub sync of every load starts over what was refused, never what got no answer.
   What was read before stays on screen, and a list that did not load keeps its toolbar: the scope
   and the filters may be what to change. A chart leaves together with its list; when only its own
   numbers failed, it says so in its place. Where every row reads its own source (Integrations), the
   rows say which failed and one line above them retries. A silent worker "is not answering", in
   those words. A message stands still: a timer only refreshes what is on screen (`refreshEvery`),
   and a read that failed has failed until it answers. The library would call it pending as soon as
   it is asked again; the app's query client keeps that from every page (`keepFailures`), so
   `isPending` is a first load and "Try again" reads "Trying…" (`useRetryState`) meanwhile. A page
   that is opened again starts over; one that says at once what failed before asks `isUnanswered`
   and `hasFailed` (`useSources` does).
7. One mouse per screen: the expression lives in the empty state (and the overview's hero); chrome
   carries no other. `idle` for empty, `sleeping` for nothing-to-do and "no matches", `confused` for
   failures and missing permissions.

## Accessibility

Every interactive element is reachable by keyboard and shows `focus-ring` (or `focus-ring-inset`
inside rows), whole: a line that truncates around a link takes `ring-room`. Lists use `DataList`'s
roving focus, which enters a row of several controls at its first, and stays at its place when the
row, or the button that was pressed, goes; dialogs and menus come from the ui package (focus
trapped, Escape closes). A popover has a `PopoverTitle` or an `aria-label`. Icon-only buttons carry
`aria-label`, and a button repeated down a list says which row it is for, in that label or through
`aria-describedby`. When what was pressed leaves with its page, the next page takes the focus
(`usePageFocus`, `console/shared/page-focus`; on `Page`'s own scroller, so Tab, the arrows and Space
go on from there, and it lets go for any other key); a list that is returned to takes it from the
page, back to its row or the one in its place. A key that scrolls goes to `Page`'s scroller too
while the focus is on nothing: the window itself has nothing to scroll. A dialog that keys open
passes `finalFocus={useFinalFocus(isOpen)}`. Code that asks whether the focus was lost asks
`isFocusAdrift()` (`@/shared/dom-events`), never `document.body`. Color never carries meaning alone:
a ring's shape repeats it and words or a `label` say it. Both themes and a 390px phone are checked
for every screen: nothing scrolls sideways except code, wide tables and long tab rows, each in its
own box.

A disabled `Button` stays focusable (`aria-disabled`; style it with `data-disabled:`), so one that
waits for its own answer never throws the keyboard back to the top of the page. A link in a page
that leads up a level takes `activeOptions={{ exact: true }}`: the router calls a link to any parent
of the page the current one. In a dialog leave the first focus to the dialog: `autoFocus` moves it
before the dialog has noted who opened it, and closing then loses the keyboard.

A button with words is called by those words, at every width. What they leave out goes before them,
`sr-only` ("Range: 24h"), never into an `aria-label` that says it another way.

What changes by itself, or answers a press, stands in a `role="status"` that is there before its
words: a screen reader skips a region that arrives with them. Where it has to arrive, as in
`NoMatches`, the words follow a moment later (`useLateWords`). It stands below a `CommandList`,
never in it: that holds options alone.

## Copy

From `docs/brand.md`: say what happened, where, and what to do, then stop. Evidence first ("3 events
in checkout.ts:42"), sentence case, no exclamation marks, no emoji, no "I noticed", ellipsis only
for pending ("Reviewing…") and in a search field. Empty states get one dry line at most. Buttons are
verbs ("Set up a project", not "Get started"): what was made here is deleted, an API key is revoked,
an account disconnected, a value in a setting removed. A person goes by their name, a GitHub account
by its login ("acme-labs"), as in front of its repositories. Numbers are real or absent; blank beats
a fake zero.

## Where things go

- New feature screens: `apps/studio/src/components/console/{feature}/` (component module: `.tsx` at
  the root, internals in `lib/`, hooks in `lib/hooks/`, types in `lib/types.ts`, barrel `index.ts`).
  Route files stay thin.
- Something two features share: `components/shared/{module}/` (cross-app: `packages/shared/ui`).
- Console-wide coordination state: `components/console/use-console-store.ts` (narrow selectors,
  `getState()` in handlers). Server state stays in React Query.
- What a page says when it is empty, quiet, scoped or did not load is tested with `renderPage`
  (`@/shared/render-page`): seed the query cache, read the HTML, or `wordsOf` it. No effect runs,
  nothing is fetched. `failReads` makes every read fail, and `passTime` (`@/shared/pass-time`) moves
  a fake clock.
- Gotchas: `DataRow`'s `render` element receives `className`, `data-slot` and `children` by
  `cloneElement`, so pass a bare `<Link …/>`; `SplitView` sizes are pixel numbers or a share with
  its sign (`42%`); `TopbarActions` renders nothing until the shell mounts; `CatExpression` in an
  `EmptyState` uses `--background` as its paper, so place it on the page background.
- New token names (a `--text-*`, `--shadow-*` or `--spacing-*` key in `tokens.css`) must also be
  registered in `cn` (`packages/shared/ui/src/lib/utils.ts`): tailwind-merge otherwise reads
  `text-<token>` as a colour and drops it beside `text-foreground`, falling back to 16px.

## References

Screens on Mobbin the direction was taken from: Linear's
[sidebar](https://mobbin.com/screens/fd1b4d88-f021-49a3-98af-4cd3a87e1d29),
[grouped list](https://mobbin.com/screens/ed670cda-0527-4716-a1a6-0159f12c4f42),
[issue with a rail](https://mobbin.com/screens/f00cc4fb-4083-43fc-a0fb-703a6c4ef771),
[command menu](https://mobbin.com/screens/f71cec1e-a119-485b-9164-969169030e1a) and
[settings](https://mobbin.com/screens/fea37c46-ab06-4d46-86c7-333ffb0db455); Sentry's
[releases](https://mobbin.com/screens/fc242c04-1347-4292-b719-e6584955cd7d); GitHub's
[review](https://mobbin.com/screens/e9bad011-d5c5-4e8d-b56f-4fba2ffde691); Vercel's
[deployments](https://mobbin.com/screens/e9576405-bcef-419a-922a-8fb84b044a54) and
[secret shown once](https://mobbin.com/screens/d6fa2659-7f0a-4cc2-81fc-2f5b16f13265); incident.io's
[workflow editor](https://mobbin.com/screens/51b7433b-9f3c-4217-9a61-bb0b371324b1); AirOps'
[inset panel](https://mobbin.com/screens/7add224e-bafe-4c01-80f9-1e86514011d0).
