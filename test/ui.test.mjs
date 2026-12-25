import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { accentVars, applyTheme } from '../ui/saman-ui.js';
import { themeRules } from '../scripts/theme-rules.mjs';

const css = readFileSync(new URL('../ui/saman-ui.css', import.meta.url), 'utf8');

/** As much of a document as `applyTheme` touches. */
function fakeDocument() {
  const attrs = new Map();
  const style = new Map();
  const classes = new Set();
  const root = {
    classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) },
    setAttribute: (k, v) => attrs.set(k, v),
    removeAttribute: (k) => attrs.delete(k),
    style: { setProperty: (k, v) => style.set(k, v), removeProperty: (k) => style.delete(k) },
  };
  return { doc: { documentElement: root }, attrs, style, classes };
}

test("saman's own accents use the tuned tokens, not derived ones", () => {
  const d = fakeDocument();
  applyTheme({ mode: 'dark', accent: '#4bce97' }, d.doc);
  assert.equal(d.attrs.get('data-theme'), 'dark');
  assert.equal(d.attrs.get('data-app'), 'wiki');
  assert.ok(d.classes.has('dark'));
  assert.equal(d.style.size, 0);
});

test("an instance's own accent is derived, and a later default removes it", () => {
  const d = fakeDocument();
  applyTheme({ mode: 'light', accent: '#ff0066' }, d.doc);
  assert.equal(d.style.get('--accent'), '#ff0066');
  assert.equal(d.style.get('--accent-foreground'), '#ffffff');
  applyTheme({ mode: 'light', accent: '#0c66e4' }, d.doc);
  assert.equal(d.style.size, 0);
  assert.equal(d.attrs.has('data-app'), false);
});

test('a bad colour never reaches a style', () => {
  assert.equal(accentVars('red; } body {'), null);
  assert.equal(accentVars('#ffe380')['--accent-foreground'], '#172b4d');
});

test('only the theme is taken from a stylesheet', () => {
  const out = themeRules(`@import 'x';
    /* a { } */
    :root,
    .light { --a: 1; }
    .dark,
    [data-theme='dark'] { --a: 2; }
    .rich-prose h1 { color: red; }
    @media print { body * { visibility: hidden; } }
    body { margin: 0 }`);
  assert.match(out, /--a: 1/);
  assert.match(out, /--a: 2/);
  assert.match(out, /body \{ margin: 0 \}/);
  assert.doesNotMatch(out, /rich-prose|print|@import/);
});

test("the stylesheet has the components and saman's theme, and loads nothing", () => {
  for (const part of ['.button--primary', '.card__title', '.chip--accent', '--accent: #0c66e4', "data-app='wiki'", '.wui-stack']) {
    assert.ok(css.includes(part), part);
  }
  assert.doesNotMatch(css, /@import|url\(\s*["']?(https?:)?\/\//);
  assert.ok(css.length < 5 * 1024 * 1024);
});
