import type { TermRoleAssignment, User } from './types';

export function getCommitteeAssignees(params: {
  users: User[];
  roleAssignments: TermRoleAssignment[];
  activeTermId: string;
  committeeId: string;
}): User[];
