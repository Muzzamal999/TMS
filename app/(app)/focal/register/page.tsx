import { requireRole } from '@/lib/auth';
import { getMyDepartment } from '@/lib/focal';
import { Card, Notice, PageHeader } from '@/components/ui';
import { RegisterStudents } from '@/components/RegisterStudents';

export default async function Register() {
  const me = await requireRole('focal_person');
  const dept = await getMyDepartment(me.department_id);
  if (!dept) return <Notice tone="warn">Your account is not linked to a department.</Notice>;
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Register students" subtitle={`${dept.name} · ${dept.university}`} />
      <Card><RegisterStudents departmentId={dept.id} departmentName={dept.name} /></Card>
      <Notice>
        Passwords are shown only once, in the downloaded Excel file. If a student loses it, open <b>Students</b> and use <b>Reset password</b>.
        Students are asked to change their password after their first sign-in.
      </Notice>
    </div>
  );
}
