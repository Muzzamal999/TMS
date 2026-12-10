import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { BackLink, Card, Empty, PageHeader } from '@/components/ui';
import { ActionForm } from '@/components/forms/ActionForm';
import { createUniversityDepartment } from '@/app/actions/university';
import { PROGRAMS } from '@/data/nsct/sections';

export default async function UniversityAdminDepartments() {
  const me = await requireRole('university_admin');
  const db = await createClient();
  const { data: depts } = await db.from('departments').select('id, name, code, program').eq('university_id', me.university_id).order('name');

  return (
    <div className="space-y-6">
      <BackLink href="/university-admin">Overview</BackLink>
      <PageHeader title="Departments" subtitle="Departments within your university." />
      <Card title="Add a department">
        <ActionForm action={createUniversityDepartment} className="space-y-3" submitLabel="Add department">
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
      </Card>
      <Card title={`Departments (${depts?.length ?? 0})`}>
        {!depts?.length ? <Empty>No departments yet.</Empty> : (
          <table className="table">
            <thead><tr><th>Name</th><th>Code</th><th>Programme</th></tr></thead>
            <tbody>
              {depts.map((d) => (
                <tr key={d.id}><td className="font-medium">{d.name}</td><td>{d.code ?? '–'}</td><td>{d.program ?? '–'}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
