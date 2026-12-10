import { requireRole } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import { StudentReport } from '@/components/StudentReport';

export default async function MyProgress() {
  const me = await requireRole('student');
  return (
    <div>
      <PageHeader title="My progress" subtitle="Accuracy by section and difficulty across all your submitted tests." />
      <StudentReport studentId={me.id} resumable />
    </div>
  );
}
