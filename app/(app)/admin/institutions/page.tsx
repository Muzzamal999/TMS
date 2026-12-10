import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, Empty, PageHeader, Badge } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { ConfirmButton } from '@/components/forms/ConfirmButton';
import { createDepartment, createUniversity, deleteUniversity } from '@/app/actions/admin';
import { createUniversityAdmin } from '@/app/actions/users';
import { CreateAccountForm } from '@/components/CreateAccountForm';
import { PROGRAMS } from '@/data/nsct/sections';

export default async function Institutions() {
  await requireRole('super_admin');
  const db = await createClient();
  const [{ data: unis }, { data: summary }, { data: admins }] = await Promise.all([
    db.from('universities').select('id, name, city, departments(id, name, code, program)').order('name'),
    db.from('v_department_summary').select('department_id, students'),
    db.from('profiles').select('id, full_name, email, university_id').eq('role', 'university_admin'),
  ]);
  const studentCount = new Map((summary ?? []).map((s) => [s.department_id, s.students]));
  const adminByUni = new Map((admins ?? []).map((a) => [a.university_id, a]));
  return (
    <div className="space-y-6">
      <PageHeader title="Universities & departments" subtitle="Register universities, then their departments. Open a department to add its focal person, students and courses." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Register a university">
          <ActionForm action={createUniversity} className="space-y-3" submitLabel="Add university">
            <div><label className="label">Name</label><input name="name" className="input" required placeholder="e.g. University of the Punjab" /></div>
            <div><label className="label">City</label><input name="city" className="input" placeholder="e.g. Lahore" /></div>
          </ActionForm>
        </Card>
        <Card title="Add a department">
          {!unis?.length ? <Empty>Add a university first.</Empty> : (
            <ActionForm action={createDepartment} className="space-y-3" submitLabel="Add department">
              <div>
                <label className="label">University</label>
                <select name="university_id" className="input" required>{unis.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Department name</label><input name="name" className="input" required placeholder="Computer Science" /></div>
                <div><label className="label">Short code</label><input name="code" className="input" placeholder="CS" /></div>
              </div>
              <div>
                <label className="label">Degree programme (sets NSCT Section II)</label>
                <select name="program" className="input" defaultValue="BS CS">
                  {PROGRAMS.map((p) => <option key={p} value={p}>{p}</option>)}
                  <option value="">Other / not a computing programme</option>
                </select>
              </div>
            </ActionForm>
          )}
        </Card>
      </div>
      {!unis?.length ? <Empty>No universities registered yet.</Empty> : unis.map((u) => (
        <Card key={u.id} title={`${u.name}${u.city ? ` · ${u.city}` : ''}`}
          actions={<ConfirmButton label="Delete university" confirmLabel="Delete with all departments and students' links?" onConfirm={deleteUniversity.bind(null, u.id)} />}>
          <div className="mb-4 rounded-lg border border-slate-200 p-3">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">University admin</div>
            {adminByUni.has(u.id) ? (
              <p className="text-sm text-slate-700"><b>{adminByUni.get(u.id)!.full_name}</b> · {adminByUni.get(u.id)!.email}</p>
            ) : (
              <CreateAccountForm scopeId={u.id} action={createUniversityAdmin} roleLabel="University admin" buttonLabel="Create university admin account" extraXlsxFields={{ University: u.name }} />
            )}
          </div>
          {!(u.departments as unknown[]).length ? <Empty>No departments yet.</Empty> : (
            <table className="table">
              <thead><tr><th>Department</th><th>Code</th><th>Programme</th><th className="text-right">Students</th><th></th></tr></thead>
              <tbody>
                {(u.departments as { id: string; name: string; code: string | null; program: string | null }[]).map((d) => (
                  <tr key={d.id}>
                    <td className="font-medium">{d.name}</td>
                    <td>{d.code ?? '–'}</td>
                    <td>{d.program ? <Badge tone="brand">{d.program}</Badge> : '–'}</td>
                    <td className="text-right">{studentCount.get(d.id) ?? 0}</td>
                    <td className="text-right"><Link className="link text-sm" href={`/admin/departments/${d.id}`}>Manage →</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      ))}
    </div>
  );
}
