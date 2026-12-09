import test from 'node:test';
import assert from 'node:assert/strict';
import { toHtml } from '../src/html.js';

test('uses the title-page title as a single-line escaped document title', () => {
  const html = toHtml('Title: A < B & "C"\n  Second line\n\n!Action');

  assert.match(html, /<title>A &lt; B &amp; &quot;C&quot; Second line<\/title>/);
});

test('explicit document title takes precedence over the title page', () => {
  const html = toHtml('Title: From screenplay\n\n!Action', { title: 'Explicit title' });

  assert.match(html, /<title>Explicit title<\/title>/);
});

test('uses the default document title when there is no title page title', () => {
  const html = toHtml('!Action');

  assert.match(html, /<title>תסריט<\/title>/);
});

test('renders a repeating draft header with the title-page draft date when enabled', () => {
  const html = toHtml('Title: My Script\nDraft date: 2026-12-08 <final>\n\n!Action', { draft: true });

  assert.match(html, /<div class="draft-header">טיוטה - 2026-12-08 &lt;final&gt;<\/div>/);
  assert.match(html, /@page \{ margin-top: 3\.5cm; \}/);
  assert.match(html, /\.draft-header \{ display: block; position: fixed;/);
});

test('renders a draft header without a date and leaves non-draft output unchanged', () => {
  const source = '!Action';
  const html = toHtml(source, { draft: true });
  const plainHtml = toHtml(source);

  assert.match(html, /<div class="draft-header">טיוטה<\/div>/);
  assert.doesNotMatch(plainHtml, /draft-header|טיוטה/);
  assert.doesNotMatch(plainHtml, /margin: 3\.5cm/);
});

test('renders print page numbers in the top-left page margin', () => {
  const html = toHtml('!Action');

  assert.match(html, /@top-left\s*\{\s*content:\s*counter\(page\)\s*"\."\s*;/);
});

test('omits the page number from a title page without hiding the next page number', () => {
  const html = toHtml('Title: My Script\n\n!Action');

  assert.match(html, /@page:first\s*\{\s*@top-left\s*\{\s*content:\s*none\s*;/);
  assert.match(html, /content:\s*counter\(page\)\s*"\."\s*;/);
});

test('keeps page numbers with draft headers and scene numbers', () => {
  const html = toHtml('.פנים. מטבח - לילה\n\n!Action', { draft: true, sceneNumbers: true });

  assert.match(html, /@top-left\s*\{\s*content:\s*counter\(page\)\s*"\."\s*;/);
  assert.match(html, /class="scene-number start">1<\/span>/);
  assert.match(html, /class="draft-header">טיוטה<\/div>/);
});
