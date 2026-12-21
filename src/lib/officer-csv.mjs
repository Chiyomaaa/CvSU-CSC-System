const REQUIRED_HEADERS = [
  'student_number',
  'first_name',
  'last_name',
  'email',
  'email_kind',
  'committee_slug',
  'position',
  'profile',
];

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

/**
 * Parse officer CSV text into structured rows.
 * Expects header: student_number,first_name,last_name,email,email_kind,committee_slug,position,profile
 */
export function parseOfficerCsv(csvText) {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { ok: false, error: 'CSV must include a header row and at least one data row.', rows: [] };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const missing = REQUIRED_HEADERS.filter((h) => !headers.includes(h));
  if (missing.length > 0) {
    return { ok: false, error: `Missing CSV columns: ${missing.join(', ')}`, rows: [] };
  }

  const indexOf = Object.fromEntries(headers.map((h, idx) => [h, idx]));
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const get = (col) => cols[indexOf[col]] ?? '';
    const emailKindRaw = get('email_kind').toLowerCase();

    rows.push({
      lineNumber: i + 1,
      student_number: get('student_number'),
      first_name: get('first_name'),
      last_name: get('last_name'),
      email: get('email').toLowerCase(),
      email_kind: emailKindRaw === 'personal' ? 'personal' : 'school',
      committee_slug: get('committee_slug'),
      position: get('position').toUpperCase(),
      profile: get('profile').toUpperCase(),
    });
  }

  return { ok: true, rows };
}
