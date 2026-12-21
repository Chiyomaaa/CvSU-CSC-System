import type { PermissionProfile, PositionType } from './types';

export interface ParsedOfficerCsvRow {
  lineNumber: number;
  student_number: string;
  first_name: string;
  last_name: string;
  email: string;
  email_kind: 'school' | 'personal';
  committee_slug: string;
  position: PositionType | string;
  profile: PermissionProfile | string;
}

export declare function parseOfficerCsv(csvText: string): {
  ok: boolean;
  error?: string;
  rows: ParsedOfficerCsvRow[];
};
