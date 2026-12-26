# Lessons

What went wrong here, and the rule it left behind.

## In production

### A background job that fails must say so

A provider's socket hung, and reviews stayed pending for ever without a line in the log. Rule: every
model call and every git subprocess has a time limit, and a review logs `review started`, then
`review completed` or `review failed`.

### A provider's timeouts are routine

One model timed out on half of the reviews of an afternoon. Rule: a timeout, a rate limit or a 5xx is
tried twice more, after 30 seconds and after 2 minutes; any other 4xx fails at once, because it would
fail the same way again. The pull request hears of the failure, in one comment per push and a check
that asks for action, not only the server's log.

### A check that fails open is worse than none

A failed review used to conclude `neutral`, so that an outage would not hold a merge. GitHub counts
`neutral` and `skipped` as passed, and then auto-merge arrived. Rule: a required check passes on a
verdict and on nothing else, and whatever holds a merge says on the pull request how to try again.

### A promise is not a queue

Reviews lived in the process that heard the webhook. When a deploy cut one off, its row said `running`
for ever and its check held the merge; a push that came while the worker was down left no trace. Rule:
write the work down before answering the webhook, prove it alive with a heartbeat instead of its age,
and let any process take it over.

### A verdict is about a diff, not about a commit

A new base branch leaves the commit as it is and changes the diff. Comparing commits alone let the
verdict on the old diff clear a merge again as soon as the review meant to replace it broke. Rule: the
newest review of a commit is the last word on it, also when it came to nothing, and a whole read that
was asked for stays owed until one is done.

### The bot's own actions come back as events

Its replies fire comment webhooks, and the threads it closes fire thread webhooks. Rule: whoever
handles a webhook leaves out what the bot did itself (`isBotLogin`), or the loop feeds itself.

### A door nobody times may be shut

Every deploy was watched at the console's pages, and they answered. Timed for the first time, the
doors that lead to the worker were silent for 21 seconds: the new worker had another address, and Bun
remembered the old one for 30. Rule: over a deploy ask every kind of door once a second, those that
studio hands on as well as its own, and count what did not come back.

### An answer that comes late finds its reader elsewhere

A decision the server refused brought the inbox back to its item. That is right for whoever still looks
at what they pressed. Four seconds later the reader was writing a comment on the next item, and the
rest of the sentence was pressed as shortcuts on the one that came back. A limit of one second did not
help quick hands, who had the next menu open by then. Rule: what an answer may do to the page depends
on how long it took and on what was pressed since. Try each one at once, late, and with a menu open.

### Rounds of review converge, until they don't

Findings got fewer and smaller from round to round, and then later rounds began to reshape earlier
ones and to take them back halfway through an argument. Rule: when a fix draws nothing but reshaped or
speculative findings, stop pushing, write down once what stays open, and ship.

## In the repository

### A test that passes alone can hang on CI

GitHub's runner takes the test files of a package in another order than a Mac, all in one process. A
spy one file never gave back, or a retry it left asleep in the background, hung a test in another file,
and nothing here ever showed it. Rule: a test ends what it starts, `mock.restore()` runs after every
test that spies, and whoever waits for the background waits with a limit and says what never came
(`eventually` in `packages/whiskers/service/tests/support`). Run a package in a few shuffled orders
before calling it done.

### A stand-in for a timer is given more than two arguments

Once in many runs a test with nothing wrong in it failed with `undefined is not an object`, from
inside Bun's Postgres driver. A test before it had put a function in place of `setTimeout` that passed
on the callback and the time, and the driver gives its own timers a third argument. The test database
takes one connection, so whenever two queries overlap the pool is turned away and tries again a
moment later: this could hit any test. Rule: a stand-in passes on everything it is given (`...own`),
and leaves alone a timer that has arguments of its own.

### `toMatchObject` writes into what it compares

`toMatchObject({ link: { href: expect.stringContaining('docs/github-app.md') } })` passed and left the
matcher itself as the `href` of a link that several pages share. A page tested later in the same
process linked to the matcher instead of the guide, in one shuffled order of three. Bun 1.4 puts every
matcher of the expected object into the received one, at any depth, in lists and in a frozen object
too; `toEqual` does not. Rule: a constant is compared with plain values or with `toEqual`, and a
matcher in `toMatchObject` is for an object the test has made itself.

### A merge can bring an older draft back without a conflict

A branch still carried the first version of something that had been improved in review and was live by
then. Where only the branch had touched the lines, git took its version and reported nothing. Rule:
after a merge read every file that both sides changed, not only the ones with conflicts. What is live
wins over an older copy of the same change, and the tests and lines that exist on neither side any more
are looked at one by one.

### A migration whose number moved is skipped without a word

Two branches each generated a migration with the same number, and one was renumbered in the merge.
Drizzle does not compare numbers: it runs an entry only when its `when` in `meta/_journal.json` is
later than that of the last one the database ran. A database that had already run the other one passed
over it silently, and the first query on the new column failed. Rule: never carry a migration over.
Remove the incoming SQL, snapshot and journal entry, generate them again on top, compare the SQL, and
put its hand-written statements back.

### A document outlives the plan it was written from

`docs/architecture.md` was written before the code. For three months it named tables nobody had made
and a rollup nobody runs, beside others that are real, and an agent that builds from it cannot tell
one from the other. Rule: a document says what is there. What was planned and dropped is one line with
its reason, a step that is done is deleted, and a test looks up every name in the documents in the
code (`packages/shared/cli/tests/documented-names.test.ts`).
