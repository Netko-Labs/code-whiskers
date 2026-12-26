# The GitHub App

CodeWhiskers works through a GitHub App of your own: it reads pull requests, posts reviews and the
`code-whiskers review` check, and signs people in. One App serves one instance, so development gets
a second one.

`<studio>` below is studio's address, the value of `BASE_URL`.

## Create it

On GitHub, as the account that owns the repositories: Settings → Developer settings → GitHub Apps →
New GitHub App.

| Field | Value |
| --- | --- |
| GitHub App name | The bot's name. Its slug, the end of `github.com/apps/<slug>`, is what people mention |
| Homepage URL | `<studio>` |
| Callback URL | `<studio>/api/auth/callback/github` |
| Expire user authorization tokens | On; studio renews them |
| Request user authorization (OAuth) during installation | Off; studio only accepts a sign-in it started |
| Setup URL | `<studio>/console`, so whoever installs the App lands in the console |
| Webhook URL | `<studio>/webhooks/github` |
| Webhook secret | A new one: `openssl rand -hex 32` |
| Where can this GitHub App be installed? | Only on this account, or Any account when the instance is for several. An account that installs it is reviewed once a member of the instance has approved it |

### Permissions

| Permission | Access | What it is for | Without it |
| --- | --- | --- | --- |
| Repository: Metadata | Read | Which repositories the App is on, and who may see them | GitHub always grants it |
| Repository: Pull requests | Read and write | Reading the pull request, posting the review, answering its threads | No reviews |
| Repository: Contents | Read and write | Reading what a push changed, the repository's own rules (`CLAUDE.md`), release commits, and the checkout the `claude` reviewer works in. Writing is for merging, and for resolving a thread: GitHub allows neither without it | With read alone, agents cannot merge, the threads of fixed findings stay open and a disputed finding cannot be withdrawn. With nothing, reviews do not know the repository's rules and the `claude` reviewer fails |
| Repository: Checks | Read and write | The `code-whiskers review` check, its *Re-run*, and knowing whether CI is green | No check on the pull request, and agents cannot find out whether it is ready to merge |
| Repository: Issues | Read and write | GitHub keeps a pull request's conversation under issues: mentions there, and the 👀 that says one was heard | Mentions work on review threads only |
| Repository: Commit statuses | Read | CI that reports statuses instead of checks, before an agent merges | The check runs decide alone and the agent is told so; it waits when GitHub shows that something else is not passing |
| Account: Email addresses | Read | The address of people who keep theirs private | They sign in with their GitHub `noreply` address |
| Repository: Merge queues | Read | Only for a repository with a merge queue: GitHub lists the event *Merge group* once this is granted | Nothing, as long as no queue waits for the check |

### Events

| Event | What it is for | Without it |
| --- | --- | --- |
| Pull request | A review when a pull request opens and on every push | Reviews happen only when someone asks for one |
| Issue comment | `@<slug>` in the conversation. GitHub lists it once Issues is granted | The bot does not hear mentions there |
| Pull request review comment | `@<slug>` on a review thread | The bot does not hear mentions there |
| Pull request review thread | Resolving or reopening a thread changes the verdict at once | It counts within about a minute, or a quarter of an hour once the last review is three days old, and the worker spends some of GitHub's hourly quota on looking |
| Check run, check suite | *Re-run* on the check reviews its pull request again, *Re-run all checks* every open one on that commit | Nothing to tick: GitHub sends both to every App that may write checks |
| Merge group | Only for a repository with a merge queue that requires the `code-whiskers review` check: the queue tests a commit of its own, and gets the check there at once | The queue waits for the check until it gives up, and drops the pull request |
| Repository | When a repository is renamed or given to another account, its projects, alert rules and releases go along at once | They do at the next event from that account, and within the hour at the latest |
| Installation target | When an account gets another login, everything of its repositories goes along at once | The same as without *Repository* |

A permission added later counts once every organization has accepted it: GitHub emails the owners,
and the installation's page asks too.

## Where each value goes

| On the App's page | Variable | In |
| --- | --- | --- |
| App ID | `GITHUB_APP_ID` | whiskers |
| Private keys → Generate a private key | `GITHUB_APP_PRIVATE_KEY_B64`: the whole file, `base64 < key.pem \| tr -d '\n'` | whiskers |
| Webhook secret | `GITHUB_WEBHOOK_SECRET` | whiskers |
| The slug | `GITHUB_BOT_HANDLE`: what people call the bot by. After you rename the App they go on using the old name until you change this. The bot knows what it wrote under either: GitHub tells it the App's name when it starts, with every check, comment and review it writes, and once an hour | whiskers |
| The slug | `GITHUB_APP_SLUG`: the console's links to the App are made of it, so change it when you rename the App | studio |
| Client ID | `GITHUB_CLIENT_ID` | studio |
| Client secrets → Generate a new client secret | `GITHUB_CLIENT_SECRET` | studio |

### Two ways to sign people in

GitHub is the only way in. The client id and secret can come from:

- **The App itself**, as above, and the better choice: each person's token says which installations
  and repositories they may see, and studio asks GitHub directly.
- **A separate OAuth App** with the same callback URL. GitHub does not let its tokens list
  installations, so studio asks the worker, which answers as the App. That takes `GITHUB_APP_ID` and
  the private key on whiskers and the same `INTERNAL_TOKEN` on both; without them people sign in and
  see no repositories, and a sync says which one is missing.

Accounts are matched by GitHub user, so changing from one to the other keeps everyone's.

### Without an App

A personal access token is enough to try the reviewer. On whiskers, `GITHUB_TOKEN` holds a token
that may read the repository and write its pull requests and issues, and `GITHUB_BOT_HANDLE` the
login of the account it belongs to: reviews are posted in that account's name, and people mention
it. With any other login there, no answer on GitHub counts, and the worker's log says so. Set the
webhook in the repository's own settings: `<studio>/webhooks/github`, content type
`application/json`, the value of `GITHUB_WEBHOOK_SECRET` as its secret, and the first four events
above.

GitHub lets only an App write a check, so there is none, and agents cannot merge. The console lists
the repositories an App is installed on, so these reviews are read on GitHub. Webhooks that got lost
are not asked for again. Once the App's id and key are set, the token is not used.

## Install it

1. Restart both apps with the new values and sign in.
2. Install the App on the repositories to review:
   `https://github.com/apps/<slug>/installations/new`. The first account is approved by itself. From
   then on people get in who can reach a repository of an approved account, and every later account
   waits in Settings → GitHub until a member approves it.
3. Open a pull request. The check appears within seconds and the review follows. The pull requests
   that were open before are read when somebody pushes to them or writes `@<slug> review`.

If nothing happens, look at Settings → General first. *Needs attention* there names a variable the
worker is missing, an id and key GitHub does not take, and a webhook secret that is not the App's; a
deployed worker logs what is missing when it starts. For anything else, the App's page → Advanced →
Recent Deliveries shows what GitHub sent and what came back. `401` means `GITHUB_WEBHOOK_SECRET` is
not the App's webhook secret; `5xx` means studio does not reach the worker at `WHISKERS_URL`. A few
of those around a deploy are normal: the worker asks GitHub for them again within minutes. No
delivery at all means the event is not ticked. A review without its check means GitHub refused it:
whiskers logs why.

## On your own machine

Signing in works at `https://studio.localhost`, because it is your browser that goes back and forth.
Webhooks need an address GitHub can reach, and the worker takes them itself: run it with
`PORTLESS=0`, open a tunnel to it (`cloudflared tunnel --url http://localhost:3002`, say) and set
the App's webhook URL to `<tunnel>/webhooks/github`.
