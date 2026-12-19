import test from 'node:test';
import assert from 'node:assert/strict';

function computeReadiness(tasks) {
  const active = tasks.filter((t) => t.status !== 'CANCELLED');
  if (active.length === 0) return { verifiedCount: 0, activeCount: 0, readinessPercent: 0 };
  const verifiedCount = active.filter((t) => t.status === 'VERIFIED').length;
  return {
    verifiedCount,
    activeCount: active.length,
    readinessPercent: Math.round((verifiedCount / active.length) * 100),
  };
}

test('computeReadiness excludes CANCELLED tasks and handles zero denominator safely', () => {
  assert.deepEqual(computeReadiness([]), { verifiedCount: 0, activeCount: 0, readinessPercent: 0 });
  assert.deepEqual(computeReadiness([{ status: 'CANCELLED' }]), {
    verifiedCount: 0,
    activeCount: 0,
    readinessPercent: 0,
  });
  assert.deepEqual(
    computeReadiness([{ status: 'VERIFIED' }, { status: 'TODO' }, { status: 'CANCELLED' }]),
    { verifiedCount: 1, activeCount: 2, readinessPercent: 50 }
  );
});
