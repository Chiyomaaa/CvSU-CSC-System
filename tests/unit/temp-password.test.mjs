import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TEMP_PASSWORD_LENGTH,
  TEMP_PASSWORD_ALPHABET,
  generateTempPassword,
} from '../../src/lib/temp-password.mjs';

const AMBIGUOUS_CHARS = ['0', 'O', 'o', '1', 'l', 'I'];

test('generateTempPassword produces 16-char password by default and enforces min length 14', () => {
  const pwd = generateTempPassword();
  assert.equal(pwd.length, DEFAULT_TEMP_PASSWORD_LENGTH);
  assert.ok(pwd.length >= 14);
  assert.equal(generateTempPassword(14).length, 14);
  assert.throws(() => generateTempPassword(13), RangeError);
});

test('generateTempPassword uses only unambiguous alphabet characters', () => {
  const allowed = new Set(TEMP_PASSWORD_ALPHABET);
  for (let i = 0; i < 50; i++) {
    const pwd = generateTempPassword();
    for (const ch of pwd) {
      assert.ok(allowed.has(ch), `Unexpected character "${ch}" in generated password`);
      assert.ok(!AMBIGUOUS_CHARS.includes(ch), `Ambiguous character "${ch}" found`);
    }
  }
});

test('generateTempPassword produces unique passwords across consecutive calls', () => {
  const seen = new Set();
  const count = 200;
  for (let i = 0; i < count; i++) {
    seen.add(generateTempPassword());
  }
  assert.equal(seen.size, count);
});
