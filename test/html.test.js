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
