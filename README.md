# n8n-nodes-strawpoll

[StrawPoll](https://strawpoll.com) nodes for [n8n](https://n8n.io). StrawPoll is an online poll
maker for quick polls, surveys and forms. Know what your audience thinks, at any size, free.

With this package, every response to one of your polls can start a workflow, and a workflow can
create polls, close them and read their results.

- **StrawPoll Trigger** starts a workflow when someone votes in or answers one of your polls,
  changes their response or deletes it.
- **StrawPoll** creates, gets, lists, closes, reopens and deletes polls, and gets their results
  with the leading option. AI agents can use it as a tool.

[Installation](#installation) · [Credentials](#credentials) · [StrawPoll Trigger](#strawpoll-trigger) ·
[StrawPoll node](#strawpoll-node) · [Example workflows](#example-workflows) ·
[Compatibility](#compatibility) · [Resources](#resources)

## Installation

In n8n, open **Settings → Community nodes**, click **Install**, enter `n8n-nodes-strawpoll` and
confirm. See n8n's
[community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation-and-management)
for other ways to install.

## Credentials

The nodes connect with a StrawPoll API key.

1. Sign in to [StrawPoll](https://strawpoll.com) (any plan, including the free one) and open
   [Settings → API keys](https://strawpoll.com/settings?tab=api).
2. Create a key with **full access**. A read-only key can read polls but cannot start the trigger
   or change polls.
3. In n8n, create a **StrawPoll API** credential and paste the key. Leave **API URL** at
   `https://strawpoll.com/api/v4`. n8n checks the key when you save.

The key acts as your StrawPoll account. You can revoke it under Settings → API keys at any time.

## StrawPoll Trigger

| Parameter | What it does                                                                      |
| --------- | --------------------------------------------------------------------------------- |
| Events    | Response Created, Response Updated, Response Deleted (any combination)            |
| Poll      | One of your polls, surveys or forms, or **All Polls**                             |
| Options   | **Ignore Test Events** skips the samples StrawPoll sends when you click Send test |

When you click **Execute step** or publish the workflow, the trigger registers its webhook with
StrawPoll; unpublishing removes it again. The webhook appears in StrawPoll under
[Integrations](https://strawpoll.com/account/integrations) and counts as one of your plan's
integrations: Free includes one, Basic three, Pro and Business any number. Every delivery is
signed, and the trigger only accepts requests with a valid signature.

Each item has:

| Field                 | What's in it                                                                    |
| --------------------- | ------------------------------------------------------------------------------- |
| `event`               | `response.created`, `response.updated`, `response.deleted` or `ping` for a test |
| `test`                | `true` for a test sent with Send test                                           |
| `form`                | The poll: `id`, `slug`, `name`, `title`, `url`                                  |
| `response.respondent` | `name`, `email` and `phone`, if the poll asked for them                         |
| `response.answers`    | Every answer with its `question`, raw `value` and readable `text`               |
| `fields`              | Each answer's text under its question, e.g. `fields["Q1 · Lunch?"]`             |

The full payload is described in StrawPoll's [webhook guide](https://strawpoll.com/docs/webhooks).

## StrawPoll node

Resource **Poll**, for polls with one question:

| Operation   | What it does                                                                                   |
| ----------- | ---------------------------------------------------------------------------------------------- |
| Create      | Creates and publishes a poll: the question, one option per line, the type and its settings     |
| Get         | Gets a poll with its options and votes                                                         |
| Get Many    | Lists your polls, newest first                                                                 |
| Get Results | Gives the leading option, whether it is tied, and one line per option with its votes or points |
| Close       | Stops the poll from taking votes                                                               |
| Reopen      | Lets a closed poll take votes again                                                            |
| Delete      | Moves the poll to the trash, or deletes it for good                                            |

Poll types for **Create**: multiple choice, ranking, ranked choice (instant runoff) and meeting
(dates like `2026-11-03` or time slots like `2026-11-03 14:00-15:00`). Additional fields set the
description, multiple answers, write-ins, required names, results visibility, the duplicate check,
a closing time, the time zone of a meeting, and whether to publish or keep a draft.

Choose a poll from the list, paste its link (`https://strawpoll.com/r/…`) or enter its ID.

## Example workflows

**Post every vote to Slack.** StrawPoll Trigger (Response Created, your poll) → Slack, with the
message `{{ $json.response.respondent.name || 'Someone' }} voted {{ $json.response.answers[0].text }}`.

**Pick lunch every Friday.** Schedule Trigger (Fridays at 10:00) → StrawPoll **Create** (question
"Where should we go for lunch?", options from a sheet or typed in) → Slack with
`{{ $json.urls.voteUrl }}` → Wait until 12:00 → StrawPoll **Get Results** with the poll ID
`{{ $('Create').item.json.id }}` → Slack: `{{ $json.leadingOption }} won` → StrawPoll **Close**.

**Add form responses to a CRM.** StrawPoll Trigger (Response Created, your sign-up form) → HubSpot
or any CRM node, mapping `{{ $json.response.respondent.email }}` and the answers from
`{{ $json.fields }}`. Set **Ignore Test Events** so tests never reach the CRM.

## Compatibility

Built and tested with n8n 2.50. The package has no runtime dependencies.

## Resources

- [StrawPoll help: Connect n8n](https://strawpoll.com/help/n8n)
- [StrawPoll API reference](https://strawpoll.com/docs/api)
- [StrawPoll webhook guide](https://strawpoll.com/docs/webhooks)
- [n8n community nodes documentation](https://docs.n8n.io/integrations/community-nodes)
- Questions and problems: [GitHub issues](https://github.com/strawpoll-com/n8n-nodes-strawpoll/issues)
  or support@strawpoll.com

## License

[MIT](LICENSE)
