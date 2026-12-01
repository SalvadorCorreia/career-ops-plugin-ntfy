// Tests for career-ops-plugin-ntfy. No network: ntfy is mocked.
// Run: node test/smoke.mjs
// Plain node:assert and a tiny runner: the career-ops registry audit allows
// node:assert but not node:test.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import plugin, { buildPublish, truncateBytes } from '../index.mjs';

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));

const ctxWith = ({ settings = {}, dryRun = false, respond } = {}) => {
  const calls = [];
  const logs = [];
  return {
    calls,
    logs,
    ctx: {
      env: { NTFY_TOPIC: 'my-private-topic_123' },
      settings,
      dryRun,
      log: m => logs.push(m),
      fetch: async (url, opts) => {
        calls.push({ url, opts });
        return respond ? respond() : { ok: true, status: 200, text: async () => '{"id":"x"}', json: async () => ({ id: 'x' }) };
      },
    },
  };
};

test('manifest declares only what the plugin does', () => {
  assert.equal(manifest.id, 'ntfy');
  assert.equal(manifest.name, 'career-ops-plugin-ntfy');
  assert.deepEqual(manifest.hooks, ['notify']);
  assert.deepEqual(manifest.requiredEnv, ['NTFY_TOPIC']);
  assert.deepEqual(manifest.allowedHosts, ['ntfy.sh']);
  assert.equal(manifest.humanInTheLoop, true);
  assert.equal(typeof plugin.notify, 'function');
});

test('sends one JSON publish to ntfy.sh with the topic in the body', async () => {
  const { ctx, calls } = ctxWith();
  assert.deepEqual(await plugin.notify({ message: '2 replies, 1 to do' }, ctx), { sent: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://ntfy.sh/');
  assert.equal(calls[0].opts.method, 'POST');
  assert.equal(calls[0].opts.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].opts.body), { topic: 'my-private-topic_123', message: '2 replies, 1 to do', title: 'career-ops' });
});

test('settings: title, priority, tags and an https click link', () => {
  const body = buildPublish({ message: 'hi' }, { title: 'Candidaturas — hoje', priority: 4, tags: ['briefcase', 'e-mail'], click: 'https://example.com/report' }, 't');
  assert.deepEqual(body, { topic: 't', message: 'hi', title: 'Candidaturas — hoje', priority: 4, tags: ['briefcase', 'e-mail'], click: 'https://example.com/report' });
});

test('bad settings and topics are refused before anything is sent', async () => {
  for (const [settings, re] of [
    [{ priority: 0 }, /priority/], [{ priority: 'high' }, /priority/], [{ title: '' }, /title/],
    [{ tags: ['a b'] }, /tags/], [{ tags: 'x' }, /tags/], [{ click: 'http://example.com' }, /click/], [{ click: 'nope' }, /click/],
  ]) assert.throws(() => buildPublish({ message: 'm' }, settings, 't'), re);
  assert.throws(() => buildPublish({ message: 'm' }, {}, ''), /NTFY_TOPIC/);
  assert.throws(() => buildPublish({ message: 'm' }, {}, 'a/b'), /NTFY_TOPIC/);
  assert.throws(() => buildPublish({ message: '   ' }, {}, 't'), /empty message/);
  const { ctx, calls } = ctxWith({ settings: { priority: 9 } });
  await assert.rejects(plugin.notify({ message: 'm' }, ctx), /priority/);
  assert.equal(calls.length, 0);
});

test('a dry run sends nothing and does not log the topic', async () => {
  const { ctx, calls, logs } = ctxWith({ dryRun: true });
  assert.deepEqual(await plugin.notify({ message: 'hello' }, ctx), { sent: false, dryRun: true });
  assert.equal(calls.length, 0);
  assert.ok(logs.length === 1 && !logs[0].includes('my-private-topic_123'));
});

test('a refused publish is an error with ntfy\'s reason', async () => {
  const { ctx } = ctxWith({ respond: () => ({ ok: false, status: 429, text: async () => '{"error":"limit reached"}' }) });
  await assert.rejects(plugin.notify({ message: 'm' }, ctx), /publish failed: 429 .*limit reached/);
});

test('long messages are cut to 4,096 bytes on a character boundary', () => {
  const long = 'ã'.repeat(5000);
  const cut = truncateBytes(long, 4096);
  assert.ok(Buffer.byteLength(cut, 'utf8') <= 4096);
  assert.ok(cut.endsWith('…') && !cut.includes('�'));
  assert.equal(truncateBytes('short', 4096), 'short');
});

let failed = 0;
for (const [name, fn] of tests) {
  try {
    await fn();
    console.log(`  ok  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL ${name}\n${err?.stack || err}`);
  }
}
console.log(`${tests.length - failed}/${tests.length} passed`);
if (failed) process.exit(1);
