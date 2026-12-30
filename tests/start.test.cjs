const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events');
const { mkdirSync, mkdtempSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { createInterface } = require('node:readline');
const test = require('node:test');

const start = require.resolve('../scripts/start.cjs');

function tempProject(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'trade-export-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

test('start fails with build instructions if out/ is missing', (t) => {
  const result = spawnSync(process.execPath, [start], { cwd: tempProject(t), encoding: 'utf8', timeout: 5000 });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /npm run build/);
});

test('serve only the export, including clean routes, navigation data and real 404s', { timeout: 10000 }, async (t) => {
  const cwd = tempProject(t);
  const files = {
    'index.html': 'homepage',
    'illinois.html': 'state',
    'illinois/aurora.html': 'city',
    'illinois/aurora/plumbing.html': 'trade',
    'illinois/aurora.txt': 'navigation',
    '_next/static/example.js': 'asset',
    '404.html': 'missing',
  };
  for (const [name, body] of Object.entries(files)) {
    const file = path.join(cwd, 'out', name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, body);
  }
  writeFileSync(path.join(cwd, 'outside.html'), 'outside');

  const child = spawn(process.execPath, [start, '--hostname', '127.0.0.1'], {
    cwd, env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => child.kill());
  const lines = createInterface({ input: child.stdout });
  const [ready] = await once(lines, 'line', { signal: AbortSignal.timeout(5000) });
  const port = ready.match(/port (\d+)$/)[1];
  const request = (route, method = 'GET') => fetch(`http://127.0.0.1:${port}${route}`, { method });
  for (const [route, text] of [
    ['/', 'homepage'], ['/illinois', 'state'], ['/illinois/aurora', 'city'],
    ['/illinois/aurora/plumbing', 'trade'], ['/illinois/aurora.txt?_rsc=abc', 'navigation'],
    ['/_next/static/example.js', 'asset'],
  ]) {
    const res = await request(route);
    assert.equal(res.status, 200, route);
    assert.equal(await res.text(), text, route);
  }
  for (const route of ['/outside', '/_next/static', '/missing']) {
    const res = await request(route);
    assert.equal(res.status, 404, route);
    assert.equal(await res.text(), 'missing', route);
  }
  assert.equal((await request('/illinois', 'HEAD')).status, 200);
  assert.equal((await request('/', 'POST')).status, 405);
});
