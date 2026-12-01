// @ts-check
// career-ops-plugin-ntfy: send a career-ops notification to your phone through ntfy.
//
// One request per notification: a JSON publish to https://ntfy.sh/ (ntfy's own
// public server), through the engine's guarded ctx.fetch. The topic name is the
// only "key": anyone who knows it can read and post to it, so it lives in .env
// and is never logged. Nothing else leaves the machine except the message.

const NTFY_URL = 'https://ntfy.sh/';
const TOPIC = /^[A-Za-z0-9_-]{1,64}$/;
/** ntfy truncates larger messages (its default message limit is 4,096 bytes). */
const MAX_MESSAGE_BYTES = 4096;

/** Cut a string to at most `max` UTF-8 bytes without splitting a character. */
export function truncateBytes(text, max) {
  if (Buffer.byteLength(text, 'utf8') <= max) return text;
  let out = '';
  for (const ch of text) {
    if (Buffer.byteLength(out + ch + '…', 'utf8') > max) break;
    out += ch;
  }
  return `${out}…`;
}

/**
 * The ntfy JSON publish body for one notification, from the hook payload and the
 * plugin's settings. Throws on a setting ntfy would reject or misread.
 * @param {{ message?: unknown }} payload
 * @param {Record<string, unknown>} settings
 * @param {string} topic
 */
export function buildPublish(payload, settings, topic) {
  if (!TOPIC.test(topic)) throw new Error('ntfy: NTFY_TOPIC must be 1 to 64 letters, digits, "-" or "_"');
  const message = typeof payload?.message === 'string' ? payload.message.trim() : '';
  if (!message) throw new Error('ntfy: nothing to send (empty message)');
  const body = { topic, message: truncateBytes(message, MAX_MESSAGE_BYTES), title: 'career-ops' };

  if (settings.title !== undefined) {
    if (typeof settings.title !== 'string' || !settings.title.trim() || settings.title.length > 100) throw new Error('ntfy: title must be text of 1 to 100 characters');
    body.title = settings.title.trim();
  }
  if (settings.priority !== undefined) {
    const p = Number(settings.priority);
    if (!Number.isInteger(p) || p < 1 || p > 5) throw new Error('ntfy: priority must be a whole number from 1 (min) to 5 (max)');
    body.priority = p;
  }
  if (settings.tags !== undefined) {
    if (!Array.isArray(settings.tags) || settings.tags.some(t => typeof t !== 'string' || !/^[A-Za-z0-9_+-]{1,40}$/.test(t))) {
      throw new Error('ntfy: tags must be a list of short words (letters, digits, "_", "+", "-")');
    }
    body.tags = settings.tags;
  }
  if (settings.click !== undefined) {
    let u;
    try { u = new URL(String(settings.click)); } catch { throw new Error('ntfy: click must be an https:// URL'); }
    if (u.protocol !== 'https:') throw new Error('ntfy: click must be an https:// URL');
    body.click = u.href;
  }
  return body;
}

export default {
  /**
   * @param {{ message?: unknown }} payload
   * @param {any} ctx
   */
  async notify(payload, ctx) {
    const body = buildPublish(payload, ctx?.settings || {}, String(ctx?.env?.NTFY_TOPIC || ''));
    if (ctx?.dryRun) {
      ctx.log(`ntfy: dry run, would send ${Buffer.byteLength(body.message, 'utf8')} bytes titled "${body.title}"`);
      return { sent: false, dryRun: true };
    }
    const res = await ctx.fetch(NTFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      // ntfy's error body is a short JSON reason (e.g. rate limited); it never echoes the topic back.
      throw new Error(`ntfy: publish failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
    }
    return { sent: true };
  },
};
