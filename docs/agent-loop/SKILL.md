---
name: whiskers-loop
description: Drive a pull request to mergeable with CodeWhiskers reviewing every push, then merge it the repository's way. Use when finishing a PR on a repository CodeWhiskers watches, or when asked to "get this PR to mergeable", "fix the review", "merge it", or "run the whiskers loop".
---

# The CodeWhiskers loop

CodeWhiskers reviews every push and answers with a verdict. Needs the `code-whiskers` MCP server
(a review-loop API key: Settings → API keys → Review loop · MCP).

1. `get_pr_context` for the PR before changing code. Follow every rule; never touch what a
   don't-flag note covers just to please the reviewer.
2. Commit and push. Note the commit sha. Where the base branch requires the `code-whiskers review`
   check, call `merge_pr(pr, auto: true)` once, right after opening the PR: GitHub merges it when
   the review turns green, and you only fix what the rounds ask.
3. `wait_for_review(pr, sha)`. A push starts a review on its own; never ask for one. It returns
   the to-fix digest: `verdict · round · head · counts`, then one line per blocker
   (`file:line · severity · claim · done when … · id`) and per suggestion. Pass
   `detail: "full"` (or call `get_findings`) only when a line is not enough to act on.
4. Verdict `mergeable` → step 8. `needs_human` → stop and hand over with `get_merge_brief`.
5. For each blocker, change the code until its `done_when` holds. If the finding is wrong, call
   `reply_to_finding` with its id, kind `disagree` and concrete evidence (file:line, a test). A
   separate checker reads the code and answers on the finding's thread, once per round. Call
   `get_findings` again after about two minutes: a finding that is gone was withdrawn, and the
   verdict followed without a push; one still there stands, and its thread says why. Do not argue
   twice in a round. No answer after five minutes: say it once more.
6. Suggestions are optional: take the cheap ones, leave the rest.
7. Back to step 2. Stop after 5 rounds or when the same blockers survive 2 rounds in a row, and
   hand over with what you tried. A push that changes only docs is not reviewed: its check
   carries the last round's verdict at once.
8. `merge_pr(pr)`. It merges only if `merge_readiness` says this repository lets agents merge and
   the PR is mergeable, with the method the repository allows (pass `method` only when it asks
   you to). If it refuses, it says why: fix that, or hand over with `get_merge_brief`. Never merge
   around it with `gh` or the web UI.

If you learned how part of the code works, `memory_write` it as one or two plain sentences scoped
to its folder.
