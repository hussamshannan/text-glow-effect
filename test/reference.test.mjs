import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bezier, corners, PALETTES, REFERENCE, STOPS } from '../dist/reference.js';

const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${v} is not ${b[i]}`));

test('the masks start and end where the project puts them', () => {
  near(corners('band', 0), REFERENCE.start.flat());
  near(corners('band', 2.97), REFERENCE.band.flat());
  near(corners('words', 3.1), REFERENCE.words.flat());
});
test('both edges move with the same curve: fast, then a long slow end', () => {
  const ease = bezier(REFERENCE.ease);
  assert.equal(ease(0), 0); assert.equal(ease(1), 1);
  assert.ok(ease(0.2) > 0.5 && ease(0.5) > 0.88);
  for (let x = 0; x < 1; x += 0.05) assert.ok(ease(x + 0.05) >= ease(x));
});
test('other words and other lengths keep the whole sweep', () => {
  const wide = corners('band', 99, 5, 2400);
  assert.ok(wide[2] > 2400 && Math.abs(wide[2] - REFERENCE.band[1][0] - (2400 - REFERENCE.ink)) < 1e-6);
  assert.deepEqual(corners('band', 1, 3.003003).map(Math.round), corners('band', 2, 6.006006).map(Math.round));
});
test('every palette starts clear and has a colour for every stop', () => {
  for (const p of Object.values(PALETTES)) { assert.equal(p.length, STOPS.length); assert.equal(p[0][1], '#000000'); for (const [, c] of p) assert.match(c, /^#[0-9a-f]{6}$/); }
});
