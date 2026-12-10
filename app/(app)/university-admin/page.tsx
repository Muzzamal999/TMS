import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { Card, Empty, Notice, PageHeader, Stat } from '@/components/ui';
import { createUniversityFocal } from '@/app/actions/users';
import { CreateAccountForm } from '@/components/CreateAccountForm';

export default async function UniversityAdminHome() {
  const me = await requireRole('university_admin');
  if (!me.university_id) return <Notice tone="warn">Your account is not linked to a university. Please contact the super admin.</Notice>;
  const db = await createClient();
  const [{ data: uni }, { data: depts }, { data: focal }] = await Promise.all([
    db.from('universities').select('id, name, city').eq('id', me.university_id).single(),
    db.from('departments').select('id, name, code, program').eq('university_id', me.university_id).order('name'),
    db.from('profiles').select('id, full_name, email').eq('role', 'university_focal').eq('university_id', me.university_id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={uni?.name ?? 'University admin'} subtitle={uni?.city ?? undefined}
        actions={<Link href="/university-admin/departments" className="btn-primary">Manage departments</Link>} />
      <div className="stagger-children grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Departments" value={depts?.length ?? 0} />
        <Stat label="University focal person" value={focal?.length ?? 0} />
      </div>
      <Card title="University focal person">
        {focal?.length ? (
          <ul className="mb-4 space-y-2">
            {focal.map((f) => (
              <li key={f.id} className="rounded-lg border border-slate-200 p-2 text-sm"><b>{f.full_name}</b> · {f.email}</li>
            ))}
          </ul>
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-500">Create the university-wide focal person, who will appoint a Head of Department for each department.</p>
            <CreateAccountForm scopeId={me.university_id} action={createUniversityFocal} roleLabel="University focal person" buttonLabel="Create account" extraXlsxFields={{ University: uni?.name ?? '' }} />
          </>
        )}
      </Card>
      <Card title={`Departments (${depts?.length ?? 0})`}>
        {!depts?.length ? <Empty>No departments yet. <Link className="link" href="/university-admin/departments">Add one</Link>.</Empty> : (
          <ul className="space-y-2 text-sm">
            {depts.map((d) => (
              <li key={d.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-2">
                <span><b>{d.name}</b> {d.code && <span className="text-slate-400">({d.code})</span>}</span>
                {d.program && <span className="text-xs text-slate-500">{d.program}</span>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
