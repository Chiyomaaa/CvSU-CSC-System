export function getCommitteeAssignees({
  users,
  roleAssignments,
  activeTermId,
  committeeId,
}) {
  const assignedIds = new Set(
    roleAssignments
      .filter(
        (r) =>
          r.academic_term_id === activeTermId &&
          r.committee_id === committeeId
      )
      .map((r) => r.user_id)
  );

  return users
    .filter(
      (u) =>
        assignedIds.has(u.id) &&
        !u.is_steward &&
        !(u.student_number && u.student_number.startsWith('TEST-'))
    )
    .sort((a, b) =>
      `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`)
    );
}
