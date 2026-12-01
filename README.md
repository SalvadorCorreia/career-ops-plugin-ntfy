# career-ops-plugin-ntfy

A [career-ops](https://github.com/career-ops-hq/career-ops) `notify` plugin: one push
notification to your phone through [ntfy](https://ntfy.sh), for example when a daily run
finds new replies or something waits for you.

ntfy is free and open source, needs no account, and has Android and iOS apps. You
subscribe to a topic name; whatever is published to that topic reaches your phone.

## Setup

1. Install the ntfy app on your phone.
2. Make up a topic name nobody will guess, for example
   `node -e "console.log('co-' + crypto.randomUUID())"`. Anyone who knows it can read
   and post to it, so treat it like a password.
3. In the app: **+** → subscribe to that topic (server `ntfy.sh`).
4. In your career-ops `.env`:

   ```
   NTFY_TOPIC=co-...
   ```

5. Install and enable the plugin, then send a test:

   ```bash
   node plugins.mjs add ntfy        # once listed in the registry
   node plugins.mjs run ntfy notify "career-ops can reach your phone"
   ```

Until it is listed, copy `manifest.json`, `index.mjs` and `skill.md` into
`plugins.local/ntfy/` in your data root.

## Settings (`config/plugins.yml`)

```yaml
plugins:
  ntfy: { enabled: true, title: "career-ops", priority: 3, tags: ["briefcase"] }
```

| Setting | Default | |
|---|---|---|
| `title` | `career-ops` | the notification's title (1 to 100 characters) |
| `priority` | ntfy's default (3) | 1 (min) to 5 (max) |
| `tags` | none | ntfy tags; emoji short codes such as `briefcase` show as icons |
| `click` | none | an `https://` link opened when you tap the notification |

## What it sends, and where

- One JSON publish to `https://ntfy.sh/` per notification, through career-ops'
  guarded `ctx.fetch` (`allowedHosts: ["ntfy.sh"]`). Nothing else is read or sent.
- The message is whatever the caller passes. Send counts and pointers, not names or
  email text: ntfy.sh topics are public to anyone who knows their name.
- Messages longer than 4,096 bytes (ntfy's limit) are cut, never split across
  notifications.
- The topic is never logged. `--dry-run` checks the settings and sends nothing.
- Self-hosted ntfy servers are not supported: the plugin can only reach `ntfy.sh`.

## Develop

```bash
node test/smoke.mjs
```

## License

MIT.
