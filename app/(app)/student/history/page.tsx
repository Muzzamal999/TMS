import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, PageHeader } from '@/components/ui';
import { AttemptList, ATTEMPT_SELECT, type AttemptRow } from '@/components/AttemptList';

export default async function History() {
  const me = await requireRole('student');
  const db = await createClient();
  const { data } = await db.from('attempts').select(ATTEMPT_SELECT).eq('student_id', me.id).order('started_at', { ascending: false }).limit(300);
  return (
    <div>
      <PageHeader title="Test history" />
      <Card><AttemptList attempts={(data ?? []) as unknown as AttemptRow[]} resumable /></Card>
    </div>
  );
}
