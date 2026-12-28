const COMMITTEE_FEATURES = {
  'media-event': [
    {
      id: 'run-sheet-builder',
      title: 'Event Run Sheet & Program Flow',
      description: 'Minute-by-minute schedule per event with segment owner, duration, and cue notes.',
      status: 'active',
      href: '/events',
    },
    {
      id: 'staging-checklist',
      title: 'Technical & Staging Checklist',
      description: 'Venue setup, AV, power, and equipment checklist linked to borrowed assets.',
      status: 'active',
      href: '/events',
    },
    {
      id: 'coverage-matrix',
      title: 'Coverage Assignment Matrix',
      description: 'Assign photographers and videographers to event slots with Drive folder links.',
      status: 'planned',
      href: null,
    },
    {
      id: 'readiness-gate',
      title: 'Event Readiness Gate',
      description: 'Pre-event gate tracking proposal approval, venue, budget, and pubmats.',
      status: 'active',
      href: '/events',
    },
    {
      id: 'post-event-debrief',
      title: 'Post-Event Debrief & Shot Log',
      description: 'Structured retrospective, attendance vs. target, and final gallery URL.',
      status: 'planned',
      href: null,
    },
  ],
  publicity: [
    {
      id: 'content-calendar',
      title: 'Content & Posting Calendar',
      description: 'Scheduled posts across social platforms with draft, review, and posted states.',
      status: 'active',
      href: '/timeline',
    },
    {
      id: 'pubmat-queue',
      title: 'Pubmat Request Queue',
      description: 'Intake queue for design and copy requests with deadlines and specs.',
      status: 'planned',
      href: null,
    },
    {
      id: 'brand-kit',
      title: 'Brand Kit & Caption Templates',
      description: 'Central hub for official colors, logos, fonts, and reusable caption packs.',
      status: 'active',
      href: '/wiki',
    },
    {
      id: 'creative-pipeline',
      title: 'Creative Approval Pipeline',
      description: 'Draft asset link -> caption check -> lead review -> Exec sign-off.',
      status: 'planned',
      href: null,
    },
    {
      id: 'campaign-log',
      title: 'Campaign Performance Log',
      description: 'Track reach, reactions, shares, and registrations per campaign.',
      status: 'planned',
      href: null,
    },
  ],
  secretariat: [
    {
      id: 'minutes-locker',
      title: 'Minutes & Motions Locker',
      description: 'Agenda, roll call, computed quorum, dual signatures, and immutable lock.',
      status: 'active',
      href: '/secretariat/minutes',
    },
    {
      id: 'action-item-converter',
      title: 'Action Items to Task Converter',
      description: 'Capture meeting action items and convert them into committee tasks.',
      status: 'active',
      href: '/secretariat/minutes',
    },
    {
      id: 'papers-register',
      title: 'Running Papers Control Register',
      description: 'Template submission, control numbers, Sec review, and Exec sign-off.',
      status: 'active',
      href: '/secretariat/papers',
    },
    {
      id: 'template-manager',
      title: 'Template Version Manager',
      description: 'Manage versioned Google Doc templates by paper type for officers.',
      status: 'planned',
      href: '/secretariat/papers',
    },
    {
      id: 'records-archive',
      title: 'Records Archive & Attendance',
      description: 'Searchable archive of locked minutes, papers, and attendance records.',
      status: 'active',
      href: '/secretariat/attendance',
    },
  ],
  finance: [
    {
      id: 'dual-gate-ledger',
      title: '3-Person Ledger & Separation of Duties',
      description: 'Recorder, Treasurer approver, and Auditor settler enforced as distinct users.',
      status: 'active',
      href: '/finance',
    },
    {
      id: 'dues-tracker',
      title: 'Semester Dues Tracker',
      description: 'Paid/unpaid member dues view per semester tied to the finance ledger.',
      status: 'active',
      href: '/roster',
    },
    {
      id: 'sponsorship-pipeline',
      title: 'Sponsorship Pipeline',
      description: 'Track sponsor prospects, pledged vs. received amounts, and deliverables.',
      status: 'planned',
      href: null,
    },
    {
      id: 'budget-vs-actual',
      title: 'Budget vs. Actual Allocation',
      description: 'Per-term and per-event budget caps with remaining balance indicators.',
      status: 'planned',
      href: null,
    },
    {
      id: 'property-custody',
      title: 'Property & Asset Custody Ledger',
      description: 'Checkout/return logs with borrower, due date, condition, and status.',
      status: 'active',
      href: '/property',
    },
  ],
  'internal-affairs': [
    {
      id: 'grievance-registry',
      title: 'Confidential Grievance Registry',
      description: 'Restricted OPEN -> UNDER_REVIEW -> RESOLVED/DISMISSED workflow.',
      status: 'active',
      href: '/grievances',
    },
    {
      id: 'officer-welfare',
      title: 'Officer Welfare & Check-in Tracker',
      description: 'Pulse check-ins, leave logs, and burnout flags linked to task load.',
      status: 'active',
      href: '/team',
    },
    {
      id: 'onboarding-clearance',
      title: 'Onboarding & Clearance Checklist',
      description: 'Track officer term onboarding and end-of-term asset/task clearance.',
      status: 'planned',
      href: null,
    },
    {
      id: 'constitution-workspace',
      title: 'Constitution & Bylaws Workspace',
      description: 'Versioned bylaws, proposed amendments, and approved resolutions.',
      status: 'active',
      href: '/wiki',
    },
    {
      id: 'standing-support',
      title: 'Standing & Excuse Review Support',
      description: 'Flag members below attendance thresholds and track interventions.',
      status: 'active',
      href: '/secretariat/attendance',
    },
  ],
  'external-affairs': [
    {
      id: 'partner-directory',
      title: 'Persistent Partner Directory',
      description: 'Cross-term partner orgs, contacts, status, and MOU/agreement links.',
      status: 'active',
      href: '/partners',
    },
    {
      id: 'partner-activity',
      title: 'Partner Term Activity Log',
      description: 'Per-term notes, co-hosted events, and deliverables per partner.',
      status: 'active',
      href: '/partners',
    },
    {
      id: 'outreach-tracker',
      title: 'External Proposal & Outreach Tracker',
      description: 'Log outgoing letters, pitches, follow-up dates, and response statuses.',
      status: 'planned',
      href: null,
    },
    {
      id: 'speaker-roster',
      title: 'Speaker / Guest / Judge Roster',
      description: 'External resource persons with expertise, affiliation, and past events.',
      status: 'planned',
      href: null,
    },
    {
      id: 'mou-renewals',
      title: 'MOU & Partnership Renewal Alerts',
      description: 'Track agreement expiry dates with upcoming renewal indicators.',
      status: 'planned',
      href: null,
    },
  ],
};

export function getCommitteeExclusiveFeatures(slug) {
  return COMMITTEE_FEATURES[slug] ?? [];
}

export function canAccessCommitteeTools({
  profile,
  userCommitteeId,
  targetCommitteeId,
}) {
  if (profile === 'EXEC_BOARD' || profile === 'STEWARD') return true;
  if (profile === 'NO_ACCESS' || !targetCommitteeId) return false;
  return userCommitteeId === targetCommitteeId;
}
