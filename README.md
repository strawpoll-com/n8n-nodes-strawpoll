# n8n-nodes-strawpoll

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
as `X-API-Key`). The credential's API URL defaults to `https://api.strawpoll.com/v4`; point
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

1. Raise `version` in `package.json` and add a line to a changelog if there is one.
2. `npm publish` from this folder with StrawPoll's npm account (`prepublishOnly` runs n8n's
   prerelease checks). Self-hosted n8n can then install `n8n-nodes-strawpoll` under
   Settings → Community nodes.
3. For n8n Cloud, submit the package for verification in the
   [n8n Creator Portal](https://creators.n8n.io). n8n asks that verified packages are
   published from GitHub Actions with provenance, have no runtime dependencies and pass
   `npx @n8n/scan-community-package n8n-nodes-strawpoll`.
4. Once it is installable, rewrite the help article `src/lib/help/articles/n8n.md` (and its
   translations) around the node, keeping the Webhook node as the alternative.
