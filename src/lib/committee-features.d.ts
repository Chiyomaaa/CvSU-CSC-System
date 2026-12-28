export interface CommitteeExclusiveFeature {
  id: string;
  title: string;
  description: string;
  status: 'active' | 'planned';
  href: string | null;
}

export function getCommitteeExclusiveFeatures(slug: string): CommitteeExclusiveFeature[];

export function canAccessCommitteeTools(params: {
  profile: string;
  userCommitteeId: string | null | undefined;
  targetCommitteeId: string;
}): boolean;
