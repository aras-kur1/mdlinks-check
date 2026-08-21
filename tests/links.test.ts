import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkContent, classify, extractLinks, stripFragment } from '../src/links.ts';

test('classify separates schemes, anchors and paths', () => {
  assert.equal(classify('https://nodejs.org/api'), 'external');
  assert.equal(classify('mailto:docs'), 'external');
  assert.equal(classify('#install'), 'anchor');
  assert.equal(classify('../api/auth.md'), 'relative');
});

test('stripFragment drops fragments and query strings', () => {
  assert.equal(stripFragment('../api/auth.md#tokens'), '../api/auth.md');
  assert.equal(stripFragment('page.md?raw=1#top'), 'page.md');
  assert.equal(stripFragment('#top'), '');
});

test('extractLinks skips fenced code blocks', () => {
  const content = '# Doc\n\n[real](./real.md)\n\n```sh\n[ignored](./ghost.md)\n```\n';
  const links = extractLinks(content, 'doc.md');
  assert.equal(links.length, 1);
  assert.equal(links[0]?.target, './real.md');
  assert.equal(links[0]?.line, 3);
});

test('extractLinks picks up reference definitions', () => {
  const content = 'See [guide][g].\n\n[g]: ./guide.md\n';
  const links = extractLinks(content, 'doc.md');
  assert.equal(links.length, 1);
  assert.equal(links[0]?.target, './guide.md');
});

test('checkContent reports targets missing from disk', () => {
  const root = mkdtempSync(join(tmpdir(), 'mdlinks-'));
  try {
    const page = join(root, 'page.md');
    writeFileSync(page, '[gone](./gone.md)\n');
    const missing = checkContent('[gone](./gone.md)\n', page, { ignore: [] });
    assert.equal(missing.length, 1);
    assert.equal(missing[0]?.resolved, join(root, 'gone.md'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('checkContent honours ignore prefixes', () => {
  const content = '[a](http://docs) [b](mailto:team) [c](./nope.md)\n';
  const missing = checkContent(content, 'docs/page.md', { ignore: ['./nope'] });
  assert.equal(missing.length, 0);
});
