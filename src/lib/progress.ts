import { Deliverable, Task, TermObjective } from './types';

export function computeDeliverableReadiness(deliverableId: string, tasks: Task[]): {
  verifiedCount: number;
  activeCount: number;
  readinessPercent: number;
} {
  const related = tasks.filter((t) => t.deliverable_id === deliverableId && t.status !== 'CANCELLED');
  const activeCount = related.length;
  if (activeCount === 0) {
    return { verifiedCount: 0, activeCount: 0, readinessPercent: 0 };
  }
  const verifiedCount = related.filter((t) => t.status === 'VERIFIED').length;
  const readinessPercent = Math.round((verifiedCount / activeCount) * 100);
  return { verifiedCount, activeCount, readinessPercent };
}

export function computeObjectiveProgress(
  objective: TermObjective,
  deliverables: Deliverable[]
): {
  totalDeliverables: number;
  verifiedDeliverables: number;
  completionPercentage: number;
} {
  const related = deliverables.filter((d) => d.objective_id === objective.id);
  const totalDeliverables = related.length;
  if (totalDeliverables === 0) {
    return { totalDeliverables: 0, verifiedDeliverables: 0, completionPercentage: 0 };
  }
  const verifiedDeliverables = related.filter((d) => d.status === 'VERIFIED').length;
  const completionPercentage = Number(((verifiedDeliverables / totalDeliverables) * 100).toFixed(2));
  return { totalDeliverables, verifiedDeliverables, completionPercentage };
}
