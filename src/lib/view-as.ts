import { PermissionProfile } from '@/lib/types';

export const VIEW_AS_COOKIE_NAME = 'csc_view_as';

export type ViewAsProfile = PermissionProfile | 'NO_ACCESS';

export interface ViewAsState {
  profile: ViewAsProfile;
  committeeId: string | null;
}

export const VIEW_AS_PROFILES: ViewAsProfile[] = [
  'EXEC_BOARD',
  'COMMITTEE_LEAD',
  'CREATIVE_STAFF',
  'SECRETARIAT',
  'FINANCE_STAFF',
  'AFFAIRS_STAFF',
  'NO_ACCESS',
];

export const COMMITTEE_SCOPED_PROFILES: ReadonlySet<ViewAsProfile> = new Set([
  'COMMITTEE_LEAD',
  'CREATIVE_STAFF',
  'SECRETARIAT',
  'FINANCE_STAFF',
  'AFFAIRS_STAFF',
]);

export function parseViewAsCookie(raw: string | undefined): ViewAsState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ViewAsState>;
    if (!parsed.profile || !VIEW_AS_PROFILES.includes(parsed.profile)) {
      return null;
    }
    const needsCommittee = COMMITTEE_SCOPED_PROFILES.has(parsed.profile);
    const committeeId =
      needsCommittee && typeof parsed.committeeId === 'string' && parsed.committeeId.trim()
        ? parsed.committeeId.trim()
        : null;
    return { profile: parsed.profile, committeeId };
  } catch {
    return null;
  }
}
