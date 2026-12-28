import test from 'node:test';
import assert from 'node:assert/strict';
import { createQrToken, getQrSecret, verifyQrToken } from '../../src/lib/qr-token.mjs';

test('verifyQrToken accepts a freshly minted token for the same event', () => {
  const now = 1_700_000_000_000;
  const secret = 'test-secret';
  const { token } = createQrToken('evt-1', secret, now);
  assert.equal(verifyQrToken('evt-1', token, secret, now), true);
  assert.equal(verifyQrToken('evt-2', token, secret, now), false);
});

test('verifyQrToken rejects malformed tokens without throwing', () => {
  const now = 1_700_000_000_000;
  const secret = 'test-secret';
  assert.equal(verifyQrToken('evt-1', '', secret, now), false);
  assert.equal(verifyQrToken('evt-1', '12345.short', secret, now), false);
  assert.equal(verifyQrToken('evt-1', '12345.a.b', secret, now), false);
  assert.equal(verifyQrToken('evt-1', 'notanumber.0123456789abcdef', secret, now), false);
});

test('verifyQrToken rejects expired tokens outside the 1-minute grace window', () => {
  const now = 1_700_000_000_000;
  const secret = 'test-secret';
  const { token } = createQrToken('evt-1', secret, now);
  assert.equal(verifyQrToken('evt-1', token, secret, now + 60_000), true);
  assert.equal(verifyQrToken('evt-1', token, secret, now + 180_000), false);
});

test('getQrSecret throws in production when no secret env var is set', () => {
  assert.throws(() => getQrSecret({ NODE_ENV: 'production' }), /must be configured/);
  assert.equal(getQrSecret({ NODE_ENV: 'development' }), 'dev-qr-secret');
  assert.equal(getQrSecret({ NODE_ENV: 'production', QR_CHECKIN_SECRET: 'prod-key' }), 'prod-key');
});
