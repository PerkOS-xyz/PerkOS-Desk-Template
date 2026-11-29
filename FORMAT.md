# The desk file

`desk.json` is one JSON object. PerkOS Runtime reads the fields below and leaves out any other field at the top of the file. Inside a question, a column or the `sparky` section, a field that is not listed here refuses the whole desk.

Run `npm run check` after every edit. It applies these rules and names the place of anything to fix.

## The desk

| Field | Required | What it is |
|---|---|---|
| `id` | Yes | The desk's identifier: lower case letters, digits and dashes, starting with a letter, at most 40 characters. Keep it for the life of the desk. |
| `format` | Yes | `1`, or `2` when the desk has `columns`. |
| `version` | Yes | A whole number, 1 or more. Raise it by one in every release: the app keeps the copy with the higher number. |
| `tier` | Yes | `public` for a desk released from a public repository. |
| `name` | Yes | One line, at most 60 characters. |
| `description` | Yes | One line, at most 300 characters. It may be empty. |
| `seats` | Yes | 1 to 8 seats. |
| `steps` | Yes | 1 to 6 steps. |
| `sparky` | No | How Sparky greets in the project's chat. |
| `home` | No | The optional cards on Home. |
| `columns` | No | The board's columns, in format 2. |

Leave `release` and `pluginsLock` out: PerkOS Runtime adds them when it installs a published release.

Every text is checked: it cannot be empty unless this page says so, cannot hold characters that cannot be seen, and cannot push words out of sight with a long blank stretch.

## Seats

```json
{ "id": "writer", "role": "builder", "name": "Writer", "optional": false, "instructions": "Write the draft from the research notes.", "uses": [] }
```

| Field | Required | What it is |
|---|---|---|
| `id` | Yes | Unique in the desk, same shape as the desk's `id`. |
| `role` | Yes | The role its agent carries, at most 40 characters. Use `builder` for a seat that does tasks and `reviewer` for a seat that reviews them. Only `reviewer` changes what the app does. |
| `name` | Yes | How the seat reads in the setup, at most 60 characters. It cannot be Sparky. |
| `optional` | No | `true` when the person may leave the seat empty. |
| `instructions` | No | Proposed for a new agent, at most 8,000 characters. The person sees them whole and can edit them before the agent is made. |
| `uses` | No | Up to 64 capability IDs a plugin gives, such as `video.trim`. Pin the plugin in `plugins.lock`. |

Every seat needs one `seat` question, so the person always sees it.

## Steps and questions

A step has an `id`, a `title` of at most 60 characters, and 1 to 10 questions. Step and question ids are unique across the desk, and nothing is asked twice. One question must ask the project's name.

| Kind | Fields | What it does |
|---|---|---|
| `folder` | `id`, `kind`, `fills`, `label`, `help`, `required` | The person chooses a folder on their computer. `fills` is `project.folder`. A desk never names a path. |
| `text` | `id`, `kind`, `fills`, `label`, `help`, `required`, `default`, `from` | One line. `fills` is `project.name`, `project.goal`, or `project.context.<id>` for a question of the desk's own. |
| `long-text` | The same as `text` | Several lines. |
| `seat` | `id`, `kind`, `seat` | The person chooses who sits in that seat. |
| `power` | `id`, `kind`, `asks` | The app asks about what the team may do, in its own words. |
| `detected` | `id`, `kind`, `shows` | The app shows what it found in the chosen folder: `repository` or `checks`. |

- `label` has at most 160 characters and `help` at most 300.
- `default` proposes an answer: at most 120 characters for the name and 1,000 for the goal.
- A question of the desk's own fills `project.context.<id>`, where `<id>` has the same shape as the desk's `id`, such as `project.context.sources`. The answer is kept with the project for its team to read. Use it for what only your desk needs to know: the sources to read, the account to post from, the window to record.
- `from` can be `repository-name`, only on the question that fills `project.name`: the app proposes the repository's name.

### What the team may do

A `power` question names one setting in `asks`. The desk gives no label and no answer.

| `asks` | The app asks |
|---|---|
| `project.access` | How far the team may reach on the computer. |
| `project.allow` | Which commands the team may run. |
| `project.review` | Who reviews finished work: the person or a reviewer agent. |
| `project.merger` | Who merges approved work. |
| `project.mergeAfterApproval` | Whether approved work merges by itself. |
| `project.selfRepair` | Whether stuck work may be recovered without the person. |
| `project.autoRun` | Whether tasks start on their own. |

A desk for work that is not code usually asks `project.access`, `project.review` and `project.autoRun`.

## Sparky

```json
"sparky": { "greeting": "I watch the drafts and the reviews for you.", "groups": ["look", "decide", "waiting", "running"] }
```

- `greeting`: one line the project's chat opens with, at most 160 characters. It is shown to the person and never told to a model.
- `groups`: which groups of decisions the desk's work can need, from `look`, `decide`, `conflicts`, `too-large`, `rounds`, `checks`, `cancelled`, `waiting`, `running`. List 1 to 9 of them, each once. Leave `groups` out to show every group. An empty list refuses the desk.

No other field is accepted here: a desk cannot give Sparky instructions, tools or settings.

## Home

`home` lists the optional cards on Home, each once: `flow`, `problems`, `load`, `open-tasks-by-computer`, `open-tasks`, `pull-requests`, `merges`. The last two are for work in a repository.

## Columns

In format 2 a desk can name its board columns. List Build, Review, Approve and Done in that order, with an optional Plan first:

```json
"columns": [
  { "id": "draft", "label": "Draft", "kind": "build", "seat": "writer" },
  { "id": "check", "label": "Check", "kind": "review", "seat": "reviewer" },
  { "id": "approve", "label": "Approve", "kind": "approve" },
  { "id": "published", "label": "Published", "kind": "done" }
]
```

`plan`, `build` and `review` columns name a required seat. The review seat has the `reviewer` role and is different from the build seat. `approve` and `done` take no seat.

## plugins.lock

Strict JSON with `source` set to `https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins` and a `plugins` object keyed by plugin ID. A pin is an exact version with the checksum of its archive:

```json
{ "version": "0.1.0", "sha256": "64 lower case hexadecimal characters" }
```

While you work, a pin may be the version alone, such as `"0.1.0"`. A release needs the checksum of every pin, and a desk whose seats use a capability must pin at least one plugin. A desk with no plugins keeps `"plugins": {}`.
