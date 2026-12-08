# PerkOS Desk Template

Start here to build a desk for PerkOS Runtime.

[PerkOS Runtime](https://perkos.xyz/runtime) is the desktop app of [PerkOS AI](https://perkos.xyz), where a small business runs its own team of AI agents on a shared board and approves every result.

A desk is the template a person picks when they start a project. It brings a team (the seats), asks the person a few questions, and the project is ready to work. A desk is one JSON file: it is data and holds no code.

## Create your desk

1. On GitHub, choose **Use this template** and create a repository named `PerkOS-Desk-<Name>`. Clone your copy.
2. Edit `desk.json`. Start from the starter desk in this repository: give it your own `id`, name and description, then write its seats and questions. [FORMAT.md](FORMAT.md) explains every field.
3. Run `npm run check`. It reads `desk.json` and `plugins.lock` with the rules PerkOS Runtime applies when it opens a desk, and it names the exact place of anything to fix.
4. Run `npm test`.

You need Node 22 or later. This repository has no dependencies to install.

## What is in a desk

```
desk.json        The seats, the steps and their questions
plugins.lock     The PerkOS Runtime plugin versions the desk was tested with
scripts/         The check and the release command
tests/           Desk files that must pass or be refused
```

- **Seats** are the roles of the team, such as a writer and a reviewer. The person chooses which of their agents sits in each one, or lets the desk propose a new agent with the instructions you wrote.
- **Steps** are the screens of the setup. Each one holds questions: the project's folder, its name and goal, who sits in each seat, and what the team may do.
- **What the team may do** is always asked by the app in its own words. A desk chooses which of those questions to ask and never sets an answer.

## Plugins

A seat can use tools that a plugin gives, such as trimming a video. Name the capability in the seat's `uses` list and pin the plugin in `plugins.lock`:

```json
{
  "source": "https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins",
  "plugins": {
    "ffmpeg": { "version": "0.1.0", "sha256": "<checksum of the plugin archive>" }
  }
}
```

Each plugin release in [PerkOS Runtime Plugins](https://github.com/PerkOS-xyz/PerkOS-Runtime-Plugins) publishes its archive and the checksum. PerkOS Runtime asks the person before it installs a desk's plugins, and it downloads only an archive whose checksum matches the pin.

## Release a version

A desk is installed from a published release of its repository, so every change people should receive needs a new release.

1. In `desk.json`, raise `version` by one. This whole number tells PerkOS Runtime which of two copies of the desk is newer.
2. In `package.json`, set `version` to the release number, such as `1.0.0`, and add a `## 1.0.0` heading to `CHANGELOG.md` that says what changed.
3. Run `npm run release:check`, then commit.
4. Create the tag, push, and publish the release:

```sh
npm run release -- v1.0.0
git push origin HEAD
git push origin v1.0.0
gh release create v1.0.0 --verify-tag --title v1.0.0 --notes "What changed in this version."
```

The release command creates the tag only when everything is committed, the versions match, and the release check passes. A release needs the checksum of every pinned plugin.

## Try it in the app

Before you release, open your desk in PerkOS Runtime as a new person would: choose it, answer its questions, create the project and take one task to the end. A desk is ready when that works with no help from you.

## Rules that keep a desk safe

A desk can come from anyone, and what it says reaches agents that hold tools. So:

- An answer fills only a place the app owns, such as the project's name or goal. A desk never names a command, a path or a setting value.
- A seat's instructions are shown whole to the person before any agent is made.
- Text with characters that cannot be seen is refused.
