import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getCommitteeExclusiveFeatures,
  canAccessCommitteeTools,
} from '../../src/lib/committee-features.mjs';

const EXPECTED_SLUGS = [
  'media-event',
  'publicity',
  'secretariat',
  'finance',
  'internal-affairs',
  'external-affairs',
];

test('every standing committee has at least 5 exclusive features', () => {
  for (const slug of EXPECTED_SLUGS) {
    const features = getCommitteeExclusiveFeatures(slug);
    assert.ok(
      features.length >= 5,
      `Expected at least 5 features for ${slug}, got ${features.length}`
    );
    for (const f of features) {
      assert.ok(f.id && f.title && f.description && f.status);
    }
  }
});

test('unknown committee slug returns empty array', () => {
  assert.deepEqual(getCommitteeExclusiveFeatures('non-existent'), []);
});

test('RBAC allows Exec Board, Steward, and assigned committee members only', () => {
  assert.equal(
    canAccessCommitteeTools({
      profile: 'EXEC_BOARD',
      userCommitteeId: null,
      targetCommitteeId: 'comm-media',
    }),
    true
  );
  assert.equal(
    canAccessCommitteeTools({
      profile: 'STEWARD',
      userCommitteeId: null,
      targetCommitteeId: 'comm-finance',
    }),
    true
  );
  assert.equal(
    canAccessCommitteeTools({
      profile: 'CREATIVE_STAFF',
      userCommitteeId: 'comm-media',
      targetCommitteeId: 'comm-media',
    }),
    true
  );
  assert.equal(
    canAccessCommitteeTools({
      profile: 'CREATIVE_STAFF',
      userCommitteeId: 'comm-media',
      targetCommitteeId: 'comm-finance',
    }),
    false
  );
  assert.equal(
    canAccessCommitteeTools({
      profile: 'NO_ACCESS',
      userCommitteeId: null,
      targetCommitteeId: 'comm-media',
    }),
    false
  );
});
