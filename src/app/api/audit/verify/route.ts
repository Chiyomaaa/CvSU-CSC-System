import 'server-only';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: appUser } = await supabase
    .from('users')
    .select('id, is_active, is_steward')
    .eq('supabase_auth_id', user.id)
    .maybeSingle();

  if (!appUser || !appUser.is_active) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  if (!appUser.is_steward) {
    const { data: execRole } = await supabase
      .from('term_role_assignments')
      .select('id')
      .eq('user_id', appUser.id)
      .eq('profile', 'EXEC_BOARD')
      .limit(1)
      .maybeSingle();

    if (!execRole) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: 'Server configuration missing' }, { status: 500 });
  }

  const admin = createAdminClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const pageSize = 500;
  let offset = 0;
  let expectedPrev = 'GENESIS';
  let checkedCount = 0;

  while (true) {
    const { data: rows, error } = await admin
      .from('immutable_audit_log')
      .select('id, table_name, record_id, action, old_state, new_state, prev_hash, row_hash')
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!rows || rows.length === 0) {
      break;
    }

    for (const row of rows) {
      if (row.prev_hash !== expectedPrev) {
        return NextResponse.json({ ok: false, brokenId: row.id, reason: 'prev_hash mismatch' });
      }
      const payload = `${row.prev_hash}|${row.table_name}|${row.record_id}|${row.action}|${JSON.stringify(
        row.new_state ?? row.old_state
      )}`;
      const computed = crypto.createHash('sha256').update(payload).digest('hex');
      if (computed !== row.row_hash) {
        return NextResponse.json({ ok: false, brokenId: row.id, reason: 'row_hash mismatch' });
      }
      expectedPrev = row.row_hash;
      checkedCount += 1;
    }

    if (rows.length < pageSize) {
      break;
    }
    offset += pageSize;
  }

  return NextResponse.json({ ok: true, checkedCount });
}
