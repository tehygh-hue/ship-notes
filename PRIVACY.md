# Privacy policy — Ship Notes (Forge app)

Last updated: 2026-12-18

Ship Notes is a Forge app for Jira distributed through Atlassian's Forge platform.

## What the app reads

When a user asks the Ship Notes Rovo agent to collect, audit or post release notes, the app calls the
Jira REST API of the Atlassian site it is installed on, acting as the app (`api.asApp()`). It reads only
the fields of completed Jira issues that the release notes need: key, summary, issue type, status,
labels, components, fix versions, description, resolution date and parent key.

## What the app stores or shares

- The app stores **no data** of its own (no Forge storage, no external database).
- The app shares no data with any third party. Atlassian Forge hosts the function; Rovo (Atlassian's AI
  assistant) passes the function's return value back to the user in the conversation.
- The only write the app performs is posting a comment on a Jira issue, and only after the user
  explicitly confirms that action in the conversation.

## Data retention and deletion

The app keeps no copies. Removing the app from a Jira site removes its access. Comments the app posted
are ordinary Jira comments and can be edited or deleted by the site's Jira users.

## Contact

Questions or requests: open an issue at https://github.com/tehygh-hue/ship-notes/issues
