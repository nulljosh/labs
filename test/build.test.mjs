import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { hostile, many } from './fixtures.mjs';

const root = new URL('..', import.meta.url);
function build(data) {
  const dir = fs.mkdtempSync(`${os.tmpdir()}/tweets-`), src = `${dir}/in.json`, out = `${dir}/out.html`;
  fs.writeFileSync(src, typeof data === 'string' ? data : JSON.stringify(data));
  const r = spawnSync(process.execPath, ['src/build.mjs', src, out], { cwd: root, encoding: 'utf8' });
  const html = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  fs.rmSync(dir, { recursive: true });
  return { status: r.status, stderr: r.stderr, html };
}
const data = html => JSON.parse(html.match(/,D=(\{.*\}),T=D\.tweets/)[1]);

test('hostile text stays text', () => {
  const { status, html } = build(hostile);
  assert.equal(status, 0);
  assert.equal(html.split('</script>').length, 2);
  assert.ok(!html.slice(html.indexOf('<script>')).includes('<img src=x'));
  assert.ok(data(html).tweets.every(t => /^\d+$/.test(t.i) && /^\w+$/.test(t.h) && /^\d{4}-\d\d-\d\d$/.test(t.d)));
  assert.equal(data(html).tweets.length, 4);
});
test('the security policy matches the one script', () => {
  const { html } = build(many(3));
  const script = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.ok(html.includes(`'sha256-${crypto.createHash('sha256').update(script).digest('base64')}'`));
  assert.ok(html.includes("default-src 'none'"));
});
test('empty list and one tweet', () => {
  assert.equal(build([]).status, 0);
  assert.equal(data(build(many(1)).html).tweets.length, 1);
});
test('bad input fails with one plain line and writes nothing', () => {
  for (const bad of ['{', '{"a":1}', '']) {
    const r = build(bad);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /^tweets: [^\n]+\n$/);
    assert.equal(r.html, '');
  }
});
test('five thousand tweets build in under a minute', () => {
  const t = Date.now(), r = build(many(5000));
  assert.equal(r.status, 0);
  assert.ok(data(r.html).tweets.every(x => Number.isFinite(x.x) && Number.isFinite(x.y)));
  assert.ok(Date.now() - t < 60000);
});
