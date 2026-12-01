---
name: career-ops-plugin-ntfy
description: How to send a career-ops notification to the user's phone through ntfy.
license: MIT
---

# ntfy plugin

Sends one push notification through ntfy (https://ntfy.sh) to the topic in the
user's `.env` (`NTFY_TOPIC`). It only sends; it reads nothing back.

## Command

- `node plugins.mjs run ntfy notify "<message>"`: send it.
- `node plugins.mjs run ntfy notify "<message>" --dry-run`: check settings, send nothing.

## What to put in a message

Counts and a pointer, not content: "3 new replies, 1 to do. Open the report." Anyone
who learns the topic name can read what is sent to it, so keep names, companies,
email text and anything personal out of the message.

## Settings (`config/plugins.yml`)

```yaml
plugins:
  ntfy: { enabled: true, title: "career-ops", priority: 3, tags: ["briefcase"] }
```

`title` (default "career-ops"), `priority` 1 to 5, `tags` (ntfy tags or emoji
short codes), `click` (an https:// link opened when the notification is tapped).
