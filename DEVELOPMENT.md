# Developing n8n-nodes-strawpoll

StrawPoll nodes for [n8n](https://n8n.io), published to npm as a community node package. It
is a separate Node project: install and build it from this folder, it is not part of the
SvelteKit build.

## What it does

| Node              | Operation    | Calls                                             |
| ----------------- | ------------ | ------------------------------------------------- |
| StrawPoll Trigger | (trigger)    | `POST /n8n/hooks` on activation, `DELETE` after   |
| StrawPoll         | Create       | `POST /polls`                                     |
| StrawPoll         | Get          | `GET /polls/{id}`                                 |
| StrawPoll         | Get Many     | `GET /polls`, 100 per page                        |
| StrawPoll         | Get Results  | `GET /polls/{id}`, reshaped: leader, ties, lines  |
| StrawPoll         | Close/Reopen | `PATCH /polls/{id}` with `isOpen`                 |
| StrawPoll         | Delete       | `DELETE /polls/{id}`, `?permanent=true` if chosen |

The StrawPoll node is usable as an AI agent tool. Both nodes are programmatic rather than
declarative: Get Results and Create reshape data, and the trigger checks signatures.

People connect with an API key from Settings → API keys (credential **StrawPoll API**, sent
as `X-API-Key`). The credential's API URL defaults to `https://strawpoll.com/api/v4`; point
it at `http://localhost:5173/api/v4` to try a local server.

## The trigger

Activating a workflow (or clicking **Listen for test event**) calls `POST /v4/n8n/hooks` with
the node's webhook URL, the chosen events and poll. StrawPoll adds an integration of type
`n8n` with `config.subscription = true` (`src/lib/server/n8n.ts`) and answers with its `id`
and signing `secret`, which the node keeps in the workflow's static data. Deliveries come
through the same dispatch, delivery log, retries and plan limit as a hand-made n8n
integration, and the node refuses any whose `X-StrawPoll-Signature` does not match. The
editor's `/webhook-test/` URL is allowed here, unlike in the integration form, because n8n
removes it again when the test ends. Deactivating calls `DELETE /v4/n8n/hooks/{id}`, and
`GET /v4/n8n/hooks/{id}` tells n8n whether the hook still exists.

Each active workflow counts against the plan's integrations (Free one, Basic three, Pro and
Business any number), so activating past the limit fails with a message to upgrade.

The trigger's output is the [webhook payload](https://strawpoll.com/docs/webhooks) plus
`test` (true for **Send test**) and `fields`, the answers keyed by question.

## Develop

```bash
npm install --ignore-scripts
npm run build
npm run lint
npm test
```

`--ignore-scripts` skips a native module of n8n's that does not build on Node 25 and that
building the nodes does not need. `npm run dev` starts n8n with the nodes linked (it needs a
Node version n8n supports, 20 to 22).

## Publish

The package is published from GitHub Actions (`.github/workflows/publish.yml`), because n8n
only verifies community nodes published with npm provenance. The workflow runs in the public
repository [strawpoll-com/n8n-nodes-strawpoll](https://github.com/strawpoll-com/n8n-nodes-strawpoll),
which holds this folder as its root. `npm publish` from a laptop is blocked by
`prepublishOnly` and would lack provenance anyway.

Once:

1. Create the empty public repository `strawpoll-com/n8n-nodes-strawpoll` on GitHub. Its name
   must match `repository` in `package.json`, or npm refuses the provenance statement.
2. On npmjs.com, create a granular access token with read and write access to packages and
   save it in that repository as the Actions secret `NPM_TOKEN`.
3. In this checkout: `git remote add n8n-github git@github.com:strawpoll-com/n8n-nodes-strawpoll.git`

Each release, from the repository root:

```bash
# raise "version" in n8n/package.json and commit, then:
git subtree split --prefix n8n -b n8n-release
git push n8n-github n8n-release:main
git tag v0.1.0 n8n-release   # the version from package.json
git push n8n-github v0.1.0
```

The tag starts the workflow: it checks the tag against the version, runs the tests, lints,
builds and publishes. Self-hosted n8n can then install `n8n-nodes-strawpoll` under
Settings → Community nodes.

After the first release, add a trusted publisher on npmjs.com (the package's settings →
Trusted publishing: GitHub Actions, `strawpoll-com` / `n8n-nodes-strawpoll` / `publish.yml`)
and delete the `NPM_TOKEN` secret; the workflow then signs in without a stored token.

Then:

- For n8n Cloud, submit the package for verification in the
  [n8n Creator Portal](https://creators.n8n.io). n8n asks for no runtime dependencies and a
  passing `npm_config_ignore_scripts=true npx -y -p @n8n/scan-community-package -p n8n-workflow scan-community-package n8n-nodes-strawpoll` (without those two additions the scanner fails on its own setup).
- Rewrite the help article `src/lib/help/articles/n8n.md` (and its translations) around the
  node, keeping the Webhook node as the alternative.
