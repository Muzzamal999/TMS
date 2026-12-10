import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, Empty, Notice, PageHeader, Stat } from '@/components/ui';
import { createHod } from '@/app/actions/users';
import { CreateAccountForm } from '@/components/CreateAccountForm';

export default async function UniversityFocalHome() {
  const me = await requireRole('university_focal');
  if (!me.university_id) return <Notice tone="warn">Your account is not linked to a university. Please contact the super admin.</Notice>;
  const db = await createClient();
  const [{ data: uni }, { data: depts }] = await Promise.all([
    db.from('universities').select('id, name').eq('id', me.university_id).single(),
    db.from('departments').select('id, name, code').eq('university_id', me.university_id).order('name'),
  ]);
  const deptIds = (depts ?? []).map((d) => d.id);
  const { data: hods } = deptIds.length
    ? await db.from('profiles').select('id, full_name, email, department_id').eq('role', 'hod').in('department_id', deptIds)
    : { data: [] };
  const hodByDept = new Map((hods ?? []).map((h) => [h.department_id, h]));

  return (
    <div className="space-y-6">
      <PageHeader title={uni?.name ?? 'University focal person'} subtitle="Appoint a Head of Department for each department." />
      <div className="stagger-children grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Departments" value={depts?.length ?? 0} />
        <Stat label="Departments with an HoD" value={hods?.length ?? 0} />
      </div>
      <Card title={`Departments (${depts?.length ?? 0})`}>
        {!depts?.length ? <Empty>No departments yet. Ask your university admin to add one.</Empty> : (
          <ul className="stagger-children space-y-3">
            {depts.map((d) => {
              const h = hodByDept.get(d.id);
              return (
                <li key={d.id} className="card">
                  <div className="mb-2 font-semibold text-slate-900">{d.name} {d.code && <span className="font-normal text-slate-400">({d.code})</span>}</div>
                  {h ? (
                    <p className="text-sm text-slate-600">Head of Department: <b>{h.full_name}</b> · {h.email}</p>
                  ) : (
                    <CreateAccountForm scopeId={d.id} action={createHod} roleLabel="Head of Department" buttonLabel="Create HoD account" extraXlsxFields={{ Department: d.name }} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
