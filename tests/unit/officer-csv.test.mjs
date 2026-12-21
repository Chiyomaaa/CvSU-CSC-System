import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOfficerCsv } from '../../src/lib/officer-csv.mjs';

test('parseOfficerCsv parses valid rows including quoted fields', () => {
  const csv = [
    'student_number,first_name,last_name,email,email_kind,committee_slug,position,profile',
    '2024-00001,"Ronie, Jr.",Javier,ronie@cvsu.edu.ph,school,secretariat,SECRETARIAT_OFFICER,SECRETARIAT',
    '2024-00002,Allyza,Salceda,allyza@gmail.com,personal,media-event,EVENT_DESIGNER,CREATIVE_STAFF',
  ].join('\n');

  const res = parseOfficerCsv(csv);
  assert.equal(res.ok, true);
  assert.equal(res.rows.length, 2);
  assert.equal(res.rows[0].first_name, 'Ronie, Jr.');
  assert.equal(res.rows[0].email_kind, 'school');
  assert.equal(res.rows[1].email_kind, 'personal');
  assert.equal(res.rows[1].committee_slug, 'media-event');
});

test('parseOfficerCsv rejects missing required headers', () => {
  const csv = 'student_number,email\n2024-00001,a@cvsu.edu.ph';
  const res = parseOfficerCsv(csv);
  assert.equal(res.ok, false);
  assert.match(res.error, /Missing CSV columns/);
});
