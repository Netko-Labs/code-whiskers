# Lessons

Failure modes observed in production and the rules they produced.

## Silent async failures are undiagnosable

A hung provider socket left review runs pending forever with zero log output;
the only symptom was "nothing happened". Rules: every LLM call carries an
`AbortSignal.timeout`, every git subprocess a kill timer, and the pipeline
logs `review started` / `review completed` / `review failed` — a background
job may never depend on nothing going wrong to stay observable.

## Provider timeouts are routine, not exceptional

`z-ai/glm-5.3-flash` via OpenRouter timed out on ~half of review calls in one
afternoon. Rules: transient failures (timeout/429/5xx) get one retry with
backoff, never blanket retries that mask 4xx; failures surface to the user as
a PR comment (deduped per head) and an `action_required` check-run conclusion,
never only in server logs. Model choice is an availability decision, not just a
cost decision.

## A check that fails open is worse than none

The failed review concluded `neutral` on purpose, so an outage would not block
a merge. Then auto-merge arrived, and GitHub counts `neutral` and `skipped` as
passed: with a rejected key, code nobody had read could merge. Rule: a required
check passes on a verdict and on nothing else, and whatever holds a merge says
on the pull request how to try again.

## A promise is not a queue

Reviews lived in the process that heard the webhook. When a deploy cut one off,
its row said `running` for ever and its check held the merge; a push that came
while the worker was down left no trace. Rules: write the work down before
answering the webhook, prove it is alive with a heartbeat instead of its age,
and let any process take it over.

## A verdict is about a diff, not about a commit

A new base branch leaves the commit as it is and changes the diff. Comparing commits alone let the
verdict on the old diff clear a merge again as soon as the review meant to replace it broke. Rule:
the newest review of a commit is the last word on it, also when it came to nothing, and a whole read
that was asked for stays owed until one is done.

## An agent's own actions echo back as events

Bot fix pushes fire `synchronize`, bot replies fire comment webhooks. Every
consumer needs self-filters (`user.type === 'Bot'`, `isBotLogin` on the
sender) or the loop feeds itself.

## Review-bot findings converge — until they don't

Severity and count shrank over rounds on real issues, then later rounds began
reshaping earlier findings and self-withdrawing mid-argument. Rule: when each
fix draws only reshaped or speculative findings, stop pushing, document the
deferrals once, and ship.
