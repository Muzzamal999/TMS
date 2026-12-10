import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { PageHeader, BackLink } from '@/components/ui';
import { StudentReport } from '@/components/StudentReport';
import { StudentActions } from '@/components/StudentActions';

export default async function StudentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireRole('super_admin', 'focal_person');
  const db = await createClient();
  const { data: s } = await db.from('v_student_summary').select('full_name, email, roll_no, department_name, university_name').eq('student_id', id).maybeSingle();
  return (
    <div>
      <BackLink href={me.role === 'super_admin' ? '/admin/students' : '/focal/students'}>Students</BackLink>
      <PageHeader
        title={s?.full_name || s?.email || 'Student'}
        subtitle={s ? [s.roll_no, s.email, s.department_name, s.university_name].filter(Boolean).join(' · ') : undefined}
        actions={s ? <StudentActions id={id} name={s.full_name || s.email} /> : undefined}
      />
      <StudentReport studentId={id} />
    </div>
  );
}
