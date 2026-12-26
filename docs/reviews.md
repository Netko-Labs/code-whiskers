# Reviews

What a push sets off, how to answer a finding, how coding agents work with the reviewer, and its
settings. How it works inside is in [`architecture.md`](architecture.md) → *The fix loop*.

The reviewer comments, suggests, and closes the conversations it began. It never pushes.

`@code-whiskers` stands for your own App: people call it by the App's slug, which is
`GITHUB_BOT_HANDLE` on the worker.

## What a push sets off

**What is read.** The first push of a pull request is read whole, a draft's too. A later one is read
for what the author changes or takes back since the last reviewed commit. A force-push and a new
base branch have all of it read again, unless it is the same change as before.
`@code-whiskers review` and **Re-run** always read.

**The same change is not read twice.** A rebase, a merge of the base branch or another base branch
often leaves a pull request as it was: it adds and takes out the same lines of the same files. The
verdict of the last review then goes over to the new commit, weighed again with what people decided
since, and the check says *the same change as in* that commit. Only a file that the base branch
changed as well is read again: its lines may stand somewhere else by now, or beside code that the
change was not written for. Where there is none, no model reads anything. When a merge comes with
commits of the author's, each such file is read beside what those change or take back. Findings move
to their new lines, and an approval that GitHub took back is given again, once each such file was
read to its end. Open blockers are checked again where the base branch brought other code along,
since that can settle them. So when the lower part of a stack is merged, the layers above it are not
reviewed again, but for a file that somebody else changed in the meantime.

In a file that the base branch left alone, the change has to begin on the same lines as before:
equal lines further down are another change. After a rebase that one is read whole, and so is one of
which the last review got no answer for a part. A file that is too long to read stays with a person.

**What the reviewer knows.** Beside the changes it gets

- the title and the description of the pull request (what they call intended is no bug) and its
  conversation,
- the repository's conventions: `CLAUDE.md` and `AGENTS.md` at the root and above the changed files,
  with the Markdown they `@import` and what that imports in turn. Up to 32,000 characters fit, the
  sections about the changed files first,
- the [team memory](#team-memory) for the changed files,
- the unresolved errors this instance has seen in those files,
- whether CI already compiles the commit: with a green check named like `type`, `tsc`,
  `check-types`, `quality` or `build`, it drops findings that say something does not compile or
  misses a caller.

What it had no room for is named in the review.

**What becomes of the open findings.** After every push each blocker still open is checked against
the code as it is then, so its fix may sit in any file. It is closed when a line of the code shows
that what it asked for holds, and the reply says which line. That a review did not raise it again
clears nothing. When the check could not be made, the finding stays open and says why. At most 12
are checked after one push: those a coding agent waits for, those the last push left unchecked, then
the most severe.

**What is not read.** Lock files, build output, generated and vendored code, snapshots, images and
other binaries, translations, bulk data and generator templates. What lies in a folder called
`build`, `out`, `target` or `coverage` passes for build output, unless that folder is inside `src`.
Somebody may have written it all the same, so the review names those files. A repository can [list
more that nobody reviews](#settings), and the review names the ones it left out for that. When a
file moves from a path that is read to one that is not, the reviewer sees the move alone.

Of a long file eight parts are read (14,000 characters each, 60,000 with Claude), and of a pull
request with more than 200,000 changed lines the 3,000 files GitHub lists. What goes beyond that, or
got no answer from the model, is named in the review, and such a review never approves.

**Docs-only pushes** pass without a model. When every file changed since the last reviewed commit
matches the repository's docs paths, the check completes as *Docs only, not reviewed* on the verdict
of the round before, weighed again with what people decided since. While a blocker is open the docs
are not read either, but the blocker is checked again: docs can be what settles it. Nor are docs
that come with a merge of the base branch. The first push is always reviewed, and
`@code-whiskers review` always reads.

**One at a time.** One review runs per pull request and three across the instance; the others wait,
and their check says `queued`. The newest push wins: an older review that waits is dropped, and one
that runs stops before its next step. Neither posts anything. Closing the pull request does the
same.

**When something breaks.** A review that fails tries again after 30 seconds and after two minutes,
unless its model gave nothing but answers that nobody can use, because those were paid for. One that
is done and that GitHub does not take is offered to it for 17 minutes. When nothing helps, the check
ends as *Review failed, not a verdict* with the conclusion `action_required`, which satisfies no
required check: press **Re-run** on it, or ask with `@code-whiskers review`. A review that a deploy
cut off starts again by itself, twice per push at most, and one that had its verdict only goes on
posting it. A push that arrives while the worker is down is reviewed once it is back, if that is
within three days. A pull request opened before the App came, or pushed to while its repository was
paused, is read when somebody pushes to it or asks.

## The verdict

A finding is critical, high, medium or low. The first two block; the others are suggestions. The
verdict is the title of the check `code-whiskers review`, with the round and what is open:

| Verdict | For agents | Conclusion | Means |
| --- | --- | --- | --- |
| Ready to merge | `mergeable` | `success` | Everything was read and nothing blocks. The bot approves |
| Needs changes | `needs_changes` | `failure` | A high finding is open, or a part was not read |
| Blocked | `blocked` | `failure` | A critical finding is open |
| Needs a person | `needs_human` | `failure` | The loop ends here: five rounds went by, or two pushes in a row left the same blockers standing though they were checked again, or nothing blocks and a file is too long to read |

No answer to a finding helps with a file that is too long to read. A person reads it, lists it as
*Not reviewed* under **Repositories** and presses **Re-run** on the check: the same commit is
reviewed again without the file, and is ready to merge if nothing else blocks. From then on nobody
reviews it in other pull requests either, until somebody takes it off the list. An agent names the
file and leaves that to a person. Only for what lies past the 3,000 files GitHub lists does the
change have to get smaller.

A round is a push that brought something of the author's to read. A rebase or a merge of the base
branch stays in the round of the review before it, also when files are read again for it, and the
alert *A pull request needs changes* comes again only for a new blocker. When a verdict ends the
loop, *Ready to merge* or *Needs a person*, the bot posts a **merge brief**: what each round fixed
or withdrew, what still blocks and what it still misses, which blockers a person settled and the bot
did not check for a fix, the suggestions, what the reviewer went without, the files it kept coming
back to, and the team notes it applied. It is one comment, kept current from then on. When the
review of a newer push fails, the brief says *Out of date*, and **Re-run** on the check has that
push read.

Two pull requests may share a commit. GitHub shows one check per name and commit, so it stays red
while either of them has something open. **Re-run** on the check reviews the one it is about, **Re-run
all checks** both.

**A merge queue** tests a commit of its own, and the check answers there at once with what stands on
the pull request; nothing is read again. *Ready to merge* lets it through. Anything else, a review
that has not ended included, takes it out of the queue, and the check names the pull request that
held it. A paused repository, a commit from while it was paused or a pull request nobody reviewed
holds no queue: the check ends as `neutral`, which GitHub counts as passed. In the queue's settings
keep *Only merge non-failing pull requests* on, since the check on a group speaks for the last pull
request in it alone. The App needs the event [*Merge group*](github-app.md#events) for this.

GitHub counts no approval from before a pull request joined a stack, though it goes on listing it;
only the lowest layer keeps its own. When one joins above that, the bot says the verdict that stands
there once more, without another review.

## Answering a finding

Insiders are heard: owners, members and collaborators of the repository, and whoever has write
access. What an outsider writes, reacts or resolves settles nothing; the next review reads it. The
bot answers where it was asked, also when nothing came of it: what was not done, why, and what to do
next. An answer that GitHub did not take is kept for an hour: ask the same again and it is posted,
without asking the model twice. It does not hear a mention in the summary of a review, nor one that
an edit adds.

| Write | On a line or a finding | On the pull request |
| --- | --- | --- |
| `@code-whiskers ignore [why]` | dismisses the finding for the whole repository and closes the conversation | — |
| `@code-whiskers fix [what]` | suggests a change you can commit | proposes one for each open blocker, or for what you name |
| `@code-whiskers remember [kind]: <note>` | keeps a note about the file | keeps a note about the repository |
| `@code-whiskers review` | reads the current commit again | the same |
| `@code-whiskers help` | lists these | the same |
| `@code-whiskers <question>` | answers from the finding and the file | answers from the changes, starting with the files you name |

A large pull request does not fit into one answer: it names the files it did not read. A change to a
workflow, a manifest or a lock file is shown and not offered as a commit. A mention inside a quote or
in code is not answered.

Or react to the comment that raised a finding: 👎 is `ignore`, 🚀 is `fix`, 😕 asks why. GitHub sends
no event for a reaction, so they are read every minute, and every quarter of an hour once the last
review is three days old or the pull request is closed. That ends 30 days after the last review, and
a day after the pull request closed.

An `ignore`, a 👎 and a conversation you resolved are answers: the finding is not raised again on
this pull request, also when its file gets another name, and holds the merge no longer. The bot does
not check it for a fix then. When you push one, leave the conversation to the bot, which closes it
once it has seen the fix. For a suggestion any plain reply of yours is an answer as well. What you
write under a finding that blocks settles nothing by itself: the next review weighs it when it
checks the code. If the bot closed one too early, open the conversation again. The finding then
counts until a push writes a line that settles it, or until one of you resolves the conversation or
reacts with 👎.

Findings can be dismissed in the console as well, and one that was dismissed, by `ignore` or 👎 too,
comes back only there. That covers it in other words too, but not the same mistake in another
function, nor in another file on the next pull request. No decision needs a push: the check, the
bot's own review and the merge brief follow within seconds, without a model. A plain reply to a
suggestion counts with the next of them, or with the next push. Answering the last blocker does not
approve a pull request that was not read whole: the bot says what gets the rest read. Before a merge
the console and the merge brief name each blocker that was let go and not checked, and say who
answered it on GitHub.

## Team memory

Notes that every review reads, for the whole repository or for some of its paths. They come from
people (`remember`, `ignore`, 👎, the console's **Memory**), from coding agents (context only), and
from the reviewer: a blocker that a push fixed becomes a lesson about that file.

| Kind | Tells the reviewer | Room in a review |
| --- | --- | --- |
| `rule` | what has to hold; breaking one blocks the merge | 9,000 characters |
| `dont-flag` | what not to raise | 6,000 |
| `context`, `preference` | what to know, what the team likes | 2,000 together |
| `lesson` | what went wrong here before | 1,500, three a file |

A review takes the notes for the files it reads, best match first. Rules and don't-flag notes that
did not fit are named on the pull request. A note holds 600 characters, and `remember` refuses a
longer one. Without a kind it is `context`.

An ignored finding and its don't-flag note stand and fall together. Bringing the finding back in the
console retires the note; retiring, deleting or undoing the note brings the finding back. Opening
the conversation again on GitHub does not, nor does taking the 👎 away: that is about one pull
request, the decision about all of them. Ignoring again with another reason changes the note, unless
somebody reworded it. **Memory → Activity** shows the newest 200 changes and undoes each.

## Coding agents

An agent pushes, waits for the review, fixes each blocker until its `done_when` holds, and pushes
again. It needs a key with the scope **Review loop and merge** from Settings → API keys, which
prints the line for Claude Code. [`agent-loop/SKILL.md`](agent-loop/SKILL.md) is a skill for the
loop.

| Tool | |
| --- | --- |
| `wait_for_review` | Waits for the review of a commit and answers with what to fix |
| `review_status` | How far the review is, without waiting |
| `get_findings` | What to fix, from the latest review |
| `get_pr_context` | What to know before the first push: the repository's notes, and what the latest review said |
| `reply_to_finding` | Says `fixed`, `disagree` or asks a question, on the finding's conversation |
| `request_review` | Another review of a commit whose review failed, was dropped or left something unread |
| `memory_search`, `memory_write` | Reads the notes; adds a context note |
| `merge_readiness`, `merge_pr` | Whether it may merge, and merging |
| `get_merge_brief` | The merge brief |

Every tool checks that the key's owner can reach the repository. A read-only key can use those that
only look.

- **What to fix** comes as a digest: the verdict with round and commit, what was not read and
  whether another review would read it, then a line per finding with its place, claim, `done when`,
  what the last check still missed, and its id, which survives the rounds. `detail: "full"` adds why
  each is a problem, the fix the reviewer proposed, the code it quotes and the conversation.
- **One wait lasts 45 seconds**, because clients drop a call that stays silent for longer. It then
  says how far the review is and to call again. When no verdict will come, it says so at once: the
  review failed, reviews are paused, the pull request is closed, or a newer push took over.
- **`fixed`** closes nothing; the review of the push that has the fix does. The answer says what is
  left. **`disagree`** has the finding checked against the code, once a round: it is withdrawn when
  a line shows it wrong, and stands otherwise, with the reason under `still missing`. An agent's word
  alone never settles a finding, and one that a person opened again waits for a push or a person.
- **`request_review`** refuses where another review would change nothing, and after three reviews of
  one commit: then a person has to look at why.
- **Merging** has to be allowed for the repository (Repositories → *Who merges*). `merge_pr` merges
  when the verdict on the current commit is `mergeable`, every other check and commit status on it
  is green and GitHub calls the pull request clean. A commit without any is given a minute for its
  CI to begin, and so is one that a rebase or a merge of the base branch brought, whose verdict can
  be there before most checks are. Where no CI begins, as with `[skip ci]` or docs pushed alone,
  what failed or still runs on the code before it holds the merge. It goes by the repository's merge
  settings and rulesets, never around them. When GitHub breaks over the merge, nobody knows whether
  it went through: `merge_pr` says so, and `merge_readiness` tells. `auto: true` turns on GitHub's
  auto-merge instead, where the base branch requires the check `code-whiskers review`. GitHub then
  waits for the checks the branch requires and for no others, so require each one that should hold a
  merge.
- **A stack** is merged from the bottom: `merge_pr` on a layer merges it with every open one below
  it, all or none, and only when each of them is ready. `merge_readiness` says how they stand, so
  `review_status` of an approved layer sends there, and the merge brief of a layer reminds a person
  of the others. Into a branch with a merge queue, `merge_pr` puts the pull request, or that part of
  the stack, into the queue, and says that it is not merged yet.

Without MCP, the same verdict is JSON at the end of the check's details, and at
`GET /v1/reviews/pr/<owner>/<repo>/<number>` with any key: blockers and suggestions with their ids,
`done_when`, and what was fixed or withdrawn since the round before. `/v1` adds why each is a
problem and the proposed fix, for which a check has no room. With `is_replaced: true` the commit was
to be reviewed again: do not merge on it.

## Settings

**Repositories** in the console has three switches for each repository: whether its pull requests
are reviewed, whether docs-only pushes are skipped, and whether agents may merge.

**While reviews are paused** nobody reads a push. Where the branch requires the check, it ends as
*Reviews are paused* with the conclusion `neutral`, which GitHub counts as passed, so that a pause
holds no merge; elsewhere a push gets no check. For a layer that is the branch its stack goes to.
The bot approves nothing, but what it approved before counts for later pushes too, unless the branch
dismisses stale approvals. A verdict on the newest commit stands, and answering its findings still
settles it; once another push has come, a person dismisses the bot's request for changes on GitHub.
A coding agent merges nothing unread: `merge_pr` refuses a commit without a verdict, its own or that
of a layer below, also with `auto: true`, and auto-merge that an agent turned on before is turned
off, also on the layers above. What a person turned on goes through.

A commit that its last verdict held stays held when a pause cuts another review of it short; one
that it cleared passes, and the check says that nobody read it again. Once reviews are resumed, a
commit from the pause keeps its check until somebody pushes or asks for a review, and until then a
merge brief from before says that nobody read it. A pull request that still waits for a check,
because its branch came to require it after the last push, gets one with the next, or when it is
closed and opened again.

Beside the switches stand two lists of paths. What counts as docs starts as `*.md` and `docs/**`.
What is not reviewed starts empty and adds to [what is never read](#what-a-push-sets-off): no review
shows such a file to a model and nothing is raised on it, but a blocker that is open there stays
open until something settles it. Only an answer about the file itself still reads it: to a question,
to `fix`, or to a coding agent's `disagree`. Both work as in a `.gitignore`: a name without a slash
matches in any folder, the last pattern that matches decides, and `!docs/api/**` takes files out
again; on the second list also some that are never read otherwise, such as `!*.csv`. A path with
brackets, such as `app/[slug]/page.tsx`, is listed as it is. Each holds 30 patterns. A change counts
from the next push, and for all of an open pull request from **Re-run** on its check.

**Settings → General → AI reviewer** picks who reviews:

| Provider | Reads | Key | Model unless you pick one |
| --- | --- | --- | --- |
| `openrouter` | the diff, in parts of 14,000 characters, six at once | `OPENROUTER_API_KEY` | `openai/gpt-6-luna` |
| `ai-gateway` | the same | `AI_GATEWAY_API_KEY` | `openai/gpt-6-luna` |
| `openai` | the same | `OPENAI_API_KEY` | `gpt-6-luna` |
| `claude` | the diff in parts of 60,000 characters, two at once, and any file of a read-only checkout | `ANTHROPIC_API_KEY` | `claude-sonnet-5-6` |

- **Checker model** (`claude` only): a second run reads every finding again in the checkout before
  it is posted, drops what the code does not prove, and corrects the severity. Off posts them
  unchecked.
- **Effort, turns and budget** (`claude` only): medium, 40 turns, and no limit in dollars until you
  set one.
- **Mentions and fixes** have a provider and a model of their own. Without a model they use the
  reviewer's, if it is of the same provider.
- **Keys** are encrypted, sent only to the worker, and never shown again.
- **Test** asks each model for one tiny answer. The review page shows what a review cost, where the
  provider says so, and Usage adds up the last seven days.

A field left empty takes the worker's variable, then the default, and says which of them applies:

| Variable | Stands in for |
| --- | --- |
| `REVIEW_PROVIDER`, `REVIEW_MODEL` | Provider and model of the reviewer |
| `REVIEW_VERIFY_MODEL` | Checker model; `off` turns it off |
| `REVIEW_AGENT_EFFORT`, `REVIEW_AGENT_MAX_TURNS`, `REVIEW_AGENT_MAX_BUDGET_USD` | Effort, turns, budget |
| `MENTION_PROVIDER`, `MENTION_MODEL` | Provider and model for mentions and fixes; `OPENROUTER_MODEL` is the older name of the second, on OpenRouter |
| the names under *Key* above | The keys |
| `REVIEW_AGENT_TIMEOUT_MS` | Has no field: how long Claude may take for one part, 600,000 |
| `CLAUDE_CODE_EXECUTABLE` | Has no field: another `claude` than the one the build ships |

**What it costs and catches.** Measured on eleven labelled pull requests with the 5.5 models: Haiku
raising and Sonnet checking was right in 75% of its findings, without a false blocker, at about
$0.03 a review; Opus alone in 82%, at about $0.27. The 5.6 models are not measured yet. For the
cheap pairing set the model to `claude-haiku-5-5` and keep the checker.

**What Claude can reach.** It opens files of the checkout and nothing else: `Read`, `Grep` and
`Glob` are its only tools, a path outside the checkout is refused, and a run in which that check
could not answer is thrown away. The repository's own `CLAUDE.md`, hooks and MCP servers are not
loaded as settings, and its environment holds neither the database's address nor the App's key. It
runs on an API key only, never on a Claude login of the machine.
