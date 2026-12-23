import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const folder = 'features/owner';
const palette = readFileSync(folder + '/owner-palette.css', 'utf8');

test('owner components use the shared palette for fixed colors', () => {
  for (const name of readdirSync(folder)) {
    if (name === 'owner-palette.css' || !/\.(css|tsx)$/.test(name)) continue;
    const source = readFileSync(folder + '/' + name, 'utf8');
    assert.doesNotMatch(source, /#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\(/i, name);
    for (const [, token] of source.matchAll(/var\((--owner-[\w-]+)/g)) {
      assert.ok(palette.includes(token + ':'), name + ' uses unknown ' + token);
    }
  }
});

function luminance(hex: string) {
  const [r, g, b] = hex.match(/../g)!.map((pair) => {
    const value = parseInt(pair, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const theme of ['light', 'dark']) {
  test(
    theme + ' button text maintains 4.5:1 contrast at rest and on hover',
    () => {
      const source =
        theme === 'light'
          ? palette.split('html[data-theme="dark"]')[0]
          : palette;
      const colors = Object.fromEntries(
        Array.from(
          source.matchAll(/--([\w-]+): #([\da-f]{6});/gi),
          ([, key, hex]) => [key, luminance(hex)],
        ),
      );
      for (const tone of [
        'primary',
        'secondary',
        'neutral',
        'success',
        'warning',
        'danger',
      ]) {
        const rule = palette
          .split("[data-tone='" + tone + "']")[1]
          .split('}')[0];
        const vars = Object.fromEntries(
          Array.from(
            rule.matchAll(/--([\w-]+): var\(--([\w-]+)\)/g),
            ([, key, name]) => [key, colors[name]],
          ),
        );
        for (const state of ['fill', 'hover']) {
          const text =
            state === 'hover'
              ? (vars['hover-label'] ?? vars.label)
              : vars.label;
          const bg = vars[state];
          const ratio =
            (Math.max(text, bg) + 0.05) / (Math.min(text, bg) + 0.05);
          assert.ok(ratio >= 4.5, tone + ' ' + state + ' contrast ' + ratio);
        }
      }
    },
  );
}
