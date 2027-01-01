# Datacade · Customer support workspace

This was the operator side of Datacade's omnichannel support platform. The code follows a conversation from the inbox into a queue, through a handoff to a person and into the team's reporting.

## Follow a handoff

- The [conversation factory](src/server-side-logic/service/conversation-factory/) handles differences between channels.
- The [handoff service](src/server-side-logic/service/conversation-handoff.service.ts) queues a request, records acceptance and transfers conversations between agents.
- The [queue-time endpoint](src/app/api/human-analytics/avg-time-in-queue/route.ts) shows how waiting time is reported.

## Related code

[Chatty](https://github.com/datacade-ai/chatty-archive)

## About this archive

This is a source archive of a retired Datacade service. It contains selected application code for review. Configuration, supporting files and integrations have been omitted or redacted, so the archive cannot run on its own.

The export preserves the dates and merge structure of the original main branch. It uses contributor aliases and replaces commit messages with file summaries. Some commits have empty diffs because the files they changed were excluded. Commit IDs have changed.
