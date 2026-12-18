# Devpost submission draft — Ship Notes (Codegeist 2026)

> Devpost requires an account; final submission is a user step. Everything below is ready to paste.

## Basics

| Field | Value |
| --- | --- |
| Project name | Ship Notes |
| Tagline | Release notes that use your team's context — and name the work that is missing it. |
| Category | Apps for Software Teams |
| Bonus prizes | Best Agents - Rovo/Assignable agents |
| Built with | Atlassian Forge, Rovo (`rovo:agent`), Jira REST API v3, Node.js 24 runtime, JavaScript |
| Repo | https://github.com/tehygh-hue/ship-notes (public, MIT) |
| Demo video | https://youtu.be/gLhBUPeGd9U (public, 2:01, channel tehygh labs) |
| Installation link | see `INSTALL_LINK.md` in the repo (Forge Developer console → Distribution → Jira, production v2.2.0) |
| App ID | `60ad3e9c-fb48-48fc-8acd-9801ab9b7417` |
| Screenshots | `docs/screenshots/01-jira-issues.png` … `05-agent-audit.png` (captured from the live demo site on 2026-12-18) |

## Bonus prize write-up — Best Agents (Rovo/Assignable agents)

The submission is a Forge app whose core module is `rovo:agent` (key `ship-notes-agent`). The agent's three
`action` modules (`collect-release-context`, `audit-context`, `post-release-note`) run as Forge functions and are
invoked by Rovo in Jira. Rovo lists "Ship Notes" among its agents with the conversation starters from the manifest,
and every write (`post-release-note`) goes through Rovo's approval card before the comment is created.

## Verified live run (2026-12-18, demo site one-atlas-a8n2h.atlassian.net, project SHIP, version 2.4.0)

- Audit of version 2.4.0: total 6, ready 4, with gaps 2 — `vague-summary` SHIP-4 ("Fix bug"), `possible-duplicate` SHIP-5/SHIP-1.
- Draft for 2.4.0: New / Improved / Fixed sections, every bullet ends with its issue key, followed by a "Before you publish" list and a question naming the target issue.
- "Post the notes to SHIP-6." → Rovo approval card → Confirm selected → comment authored by **Ship Notes** with ADF heading, bold marks, bullet lists and a rule.
- `npm test`: 11/11 passing; `forge lint`: no issues; `forge deploy -e production`: v2.2.0.

## Inspiration

Release notes fail for a boring reason: the work that shipped does not carry the context the notes need.
An issue is Done but never got a fix version, so it silently misses the release. A summary says
"Fix bug", so nobody can tell the customer what changed. Two issues describe the same fix, so the notes
claim it twice. The writing is the easy part — the context is the hard part.

We build small tools for a one-person operation, where every release note we get wrong costs a support
message. So we wanted an agent that reads the project's work, not one that writes confident prose from
nothing.

## What it does

Ship Notes is a Rovo agent inside Jira with three actions.

1. **Collect release context** (`collect-release-context`) — pulls completed issues for a project and
   fix version (`statusCategory = Done AND fixVersion = "2.4.0"`), keeping only the fields release notes
   need: key, summary, type, labels, components, versions, description presence, resolution date.
2. **Audit context** (`audit-context`) — applies deterministic rules to find the four reasons notes go
   wrong: `no-fix-version`, `no-description`, `vague-summary`, `possible-duplicate`. It returns
   `ready`, `withGaps`, and the top three gap types, each attached to an issue key.
3. **Post the confirmed note** (`post-release-note`) — converts the note the user approved into Atlassian
   Document Format and posts it as an issue comment. The agent's prompt forbids posting without an
   explicit confirmation in the same conversation, and the function rejects malformed issue keys and
   oversized notes.

The agent writes New / Improved / Fixed sections, ends every bullet with its issue key, and appends a
"Before you publish" list naming the issues with gaps. If the search returns nothing, it says so instead
of inventing a release.

## How we built it

- Forge app with one `rovo:agent` module and three `action` modules, each backed by a Forge function
  (`nodejs24.x` runtime, `@forge/api` `requestJira` with `api.asApp()`).
- All judgment that must be reproducible lives in `src/core.js` as pure functions (JQL builder with
  project-key validation against injection, summary vagueness heuristic, duplicate detection by word-set
  similarity, ADF conversion). The agent handles language; the rules handle correctness.
- Scopes: `read:jira-work`, `write:jira-work`.

## Challenges we ran into

- **Forge action manifests want tight inputs.** Keeping `fixVersion` optional while still producing a
  useful query meant two JQL paths (version-pinned vs. last-N-days window) and a clear message when the
  result is empty.
- **Vagueness is subjective.** A rule can only catch the obvious cases ("Fix bug", "Misc", fewer than
  five words). We kept the rule conservative and made the agent report the exact summary it flagged, so a
  reviewer can disagree with it.
- **Duplicates arrive as wording, not as links.** Comparing word sets at a 0.8 threshold caught the
  "…after refresh" / "…after page refresh" pair without flagging unrelated issues in our fixtures.
- **ADF is strict about adjacent lists.** Posting two separate bullet lists in a row fails; the converter
  merges consecutive `bulletList` nodes.

## Accomplishments that we're proud of

- 9 unit tests over the pure logic (`npm test`), including a JQL injection rejection test.
- The agent cannot silently post: the tool description, the prompt, and the function all guard the write.
- The audit output is small enough for an agent to read in one step (`ready`, `withGaps`, `topGaps`)
  instead of dumping a Jira payload.

## What we learned

Handing a model a raw Jira response makes it guess. Handing it a short, pre-audited list of issues plus
the reasons some are unreliable makes it accurate — and lets a human check the reasoning in seconds.

## What's next

- Teamwork Graph: read linked goals and decisions so the note can say *why* the change matters.
- Expose the same actions over `rovo:mcp` so other agents can call them as tools.
- A scheduled trigger that opens a draft every release cut, so the notes are ready before the release
  manager asks.

## Testing instructions (for judges)

1. Open the installation link, choose your Jira site, approve the requested scopes (read/write Jira work).
2. In Jira, open any issue and start the **Ship Notes** agent from the Rovo chat panel.
3. Try: "Audit which shipped issues are missing context for project `<KEY>`, version `<VERSION>`."
   — you should get counts, gap types, and issue keys. With no version, it uses the last 30 days.
4. Try: "Draft release notes for `<VERSION>`." — the agent collects context, drafts sections with issue
   keys, then runs the audit and lists gaps.
5. Ask it to post the draft to a specific issue. It must ask you to confirm first; only after you say yes
   does it post a comment.
6. If your site has no Rovo enabled, the actions still run from the agent only after Rovo is activated by
   an admin (Settings → Rovo). Note this in your test notes.

## Known limitations

- Rovo must be enabled on the site; the app has no standalone UI, by design (agent-first).
- The duplicate detector compares summaries only, not linked issues.
- Notes are posted as a comment on an issue the user names; creating a Confluence page is out of scope for
  this submission.
