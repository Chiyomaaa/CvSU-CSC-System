import test from 'node:test';
import assert from 'node:assert/strict';
import { getCommitteeAssignees } from '../../src/lib/committee-assignees.mjs';

const TERM_ID = 'term-1';
const OTHER_TERM_ID = 'term-2';
const MEDIA_COMMITTEE_ID = 'comm-media';
const FINANCE_COMMITTEE_ID = 'comm-finance';

const users = [
  { id: 'u-officer', student_number: '2024-001', first_name: 'Zoe', last_name: 'Officer', is_steward: false },
  { id: 'u-head', student_number: '2024-002', first_name: 'Angel', last_name: 'Head', is_steward: false },
  { id: 'u-other-exec', student_number: '2024-003', first_name: 'Joseph', last_name: 'OtherExec', is_steward: false },
  { id: 'u-other-comm', student_number: '2024-004', first_name: 'Lyan', last_name: 'Finance', is_steward: false },
  { id: 'u-old-term', student_number: '2024-005', first_name: 'Sam', last_name: 'OldTerm', is_steward: false },
  { id: 'u-steward', student_number: '2024-006', first_name: 'Sys', last_name: 'Steward', is_steward: true },
  { id: 'u-test', student_number: 'TEST-001', first_name: 'Test', last_name: 'User', is_steward: false },
];

const roleAssignments = [
  { academic_term_id: TERM_ID, user_id: 'u-officer', committee_id: MEDIA_COMMITTEE_ID, profile: 'CREATIVE_STAFF' },
  { academic_term_id: TERM_ID, user_id: 'u-head', committee_id: MEDIA_COMMITTEE_ID, profile: 'EXEC_BOARD' },
  { academic_term_id: TERM_ID, user_id: 'u-other-exec', committee_id: null, profile: 'EXEC_BOARD' },
  { academic_term_id: TERM_ID, user_id: 'u-other-comm', committee_id: FINANCE_COMMITTEE_ID, profile: 'EXEC_BOARD' },
  { academic_term_id: OTHER_TERM_ID, user_id: 'u-old-term', committee_id: MEDIA_COMMITTEE_ID, profile: 'CREATIVE_STAFF' },
  { academic_term_id: TERM_ID, user_id: 'u-steward', committee_id: MEDIA_COMMITTEE_ID, profile: 'COMMITTEE_LEAD' },
  { academic_term_id: TERM_ID, user_id: 'u-test', committee_id: MEDIA_COMMITTEE_ID, profile: 'CREATIVE_STAFF' },
];

test('returns only active-term members and Exec head assigned to the committee, sorted by name', () => {
  const result = getCommitteeAssignees({
    users,
    roleAssignments,
    activeTermId: TERM_ID,
    committeeId: MEDIA_COMMITTEE_ID,
  });

  assert.deepEqual(
    result.map((u) => u.id),
    ['u-head', 'u-officer']
  );
});

test('excludes Exec Board members assigned to no committee or a different committee', () => {
  const result = getCommitteeAssignees({
    users,
    roleAssignments,
    activeTermId: TERM_ID,
    committeeId: MEDIA_COMMITTEE_ID,
  });

  const ids = result.map((u) => u.id);
  assert.equal(ids.includes('u-other-exec'), false);
  assert.equal(ids.includes('u-other-comm'), false);
});
