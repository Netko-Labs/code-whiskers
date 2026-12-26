---
name: whiskers-loop
description: Drive a pull request to mergeable with CodeWhiskers reviewing every push, then merge it the repository's way. Use when finishing a PR on a repository CodeWhiskers watches, or when asked to "get this PR to mergeable", "fix the review", "merge it", or "run the whiskers loop".
---

# The CodeWhiskers loop

CodeWhiskers reviews every push and answers with a verdict. Needs the `code-whiskers` MCP server
and a "Review loop and merge" API key (Settings → API keys). That key acts for the person who made
it: it replies on threads, asks for another review, adds context notes, and merges pull requests in
the repositories where a person let agents merge (Repositories, **Who merges**).
A read-only key can look at everything here and is refused when it acts.

1. `get_pr_context` for the PR before changing code. Follow every rule; never touch what a
   don't-flag note covers just to please the reviewer. `status.next` says what the PR needs now;
   `review_status` answers the same without the notes. No PR yet: `memory_search(repo, paths)` with
   the files you will touch. It answers `{ total, truncated, notes }`, the best 30 notes at most;
   when `truncated` is true, ask again with fewer files or with `query` words that fit the change.
2. Commit and push. Note the commit sha. Where the base branch requires the `code-whiskers review`
   check, call `merge_pr(pr, auto: true)` once, right after opening the PR: GitHub merges it when
   the review and the other required checks turn green, and you only fix what the rounds ask. A
   check the branch does not require does not hold that merge.
3. `wait_for_review(pr, sha)`. A push starts its review by itself. One call waits 45 seconds at
   most and a review takes minutes, so while it answers that the review is not done, call it again
   with the same sha. Then it returns the to-fix digest: `verdict · round · head · counts`, then
   one line per blocker (`file:line · severity · claim · done when … · id`) and per suggestion.
   Pass `detail: "full"` (or call `get_findings` with it) only when a line is not enough to act on:
   it adds why each is a problem, the fix the reviewer proposed, the code it quotes and the thread.
   Read what else it says before you act:
   - `Incomplete: 2 of 9 sections could not be reviewed`: no blockers does not mean nothing is left.
     Fix what is listed and push, which has everything read; with nothing to fix, `request_review(pr)`
     and wait again. A file too long to read is for a person: name it when you hand over. Once they
     have read it they can list it as not reviewed under Repositories in the console and press
     Re-run on the check; whether to is their decision, not yours.
   - `Not reviewed, as set under Repositories …`: a person decided that nobody reads these files. No
     review will find a mistake you make there, so check it yourself.
   - `still missing: …` on a blocker: your last push, or your objection, was checked against it and
     this is what the code does not show yet. Start there, not from the claim. If the code has it
     already, where the check of your push did not look, there is nothing to push: `disagree`
     (step 5) and name that line.
   - `not checked again: …` on a blocker: nobody could look at your last push. If the fix is in it,
     `request_review(pr)` has only that checked; do not change the code again to please it.
   - `Since the last round: …`: these ids are settled. Leave them alone.
   When it returns an error instead, waiting longer is no use; do what it says:
   - The push could not be reviewed (a provider failed, or the review was dropped):
     `request_review(pr)` once, then wait again. If that fails too, stop and hand over with the
     reason. `request_review` refuses when nothing is left to ask: a fresh push never needs it, and
     a review that is cut off starts again by itself.
   - Reviews are paused, or the PR is closed: stop and say so.
   - Your sha is not the newest push: wait for the one it names.
4. Verdict `mergeable` → step 8. `needs_human` → stop and hand over with `get_merge_brief`.
5. For each blocker, change the code until its `done_when` holds, in whatever file the fix belongs:
   every review checks each open blocker against the code, and lets go of it only on a line that
   shows the fix. When that line is far from the one named, say where it is once you pushed, with
   `reply_to_finding`, kind `fixed`: it says what is left until the finding closes, and the review
   answers on the thread. If the finding is wrong, call `reply_to_finding` with its id, kind
   `disagree` and concrete evidence (file:line, a test). A separate checker reads the code and
   answers on the finding's thread, once per round. Call `get_findings` again after about two
   minutes: a finding that is gone was withdrawn, and the verdict followed without a push; one that
   stands says under `still missing` what the checker found. Do not argue twice in a round. No answer
   after five minutes: say it once more. Never answer a finding or resolve its conversation with
   `gh` or in the browser: under your person's account that is their own decision, and nothing is
   checked. The bot closes the conversation once it has seen the fix.
6. Suggestions are optional: take the cheap ones, leave the rest.
7. Back to step 2. Stop after 5 rounds or when the same blockers survive 2 rounds in a row, and
   hand over with what you tried; one that was `not checked again` has not survived a round. A push
   that changes only docs is not read, and after a rebase or a merge of the base branch only the
   files that it changed as well: the check carries the last round's verdict at once, or as soon as
   those files were read and the blockers still open were checked again.
8. `merge_pr(pr)`. It merges only if `merge_readiness` says this repository lets agents merge and
   the PR is mergeable, with the method the repository allows (pass `method` only when it asks
   you to). If it refuses, it says why: fix that, or hand over with `get_merge_brief`. Never merge
   around it with `gh` or the web UI.
   - In a stack of PRs, `merge_pr` on a layer merges it and every open one below it, all or none:
     call it on the highest that may go in. What holds a lower layer is fixed there; then rebase the
     ones above it and push them too.
   - `merged: false` is no refusal. GitHub is still merging, or the PR waits in the merge queue: ask
     `merge_readiness` a minute later, and call `merge_pr` again if it is still open: when GitHub
     refused it meanwhile, the answer says why. When the queue dropped it, the PR's timeline does:
     settle that first.

If you learned how part of the code works, `memory_write` it as one or two plain sentences scoped
to its folder.
