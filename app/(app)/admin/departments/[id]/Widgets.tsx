'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createFocalPerson } from '@/app/actions/users';
import { setCourseDepartment, updateDepartment } from '@/app/actions/admin';
import { downloadXlsx } from '@/lib/spreadsheet';

export function FocalPersonForm({ departmentId, departmentName, universityName }: { departmentId: string; departmentName: string; universityName: string }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ email: string; password: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        <div><label className="label">Full name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label">Email</label><input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      </div>
      <button className="btn-primary" disabled={pending || !name || !email}
        onClick={() => start(async () => {
          setError(null);
          const r = await createFocalPerson(departmentId, name, email);
          if (r.error) setError(r.error);
          else { setResult({ email: email.trim().toLowerCase(), password: r.password! }); setName(''); setEmail(''); router.refresh(); }
        })}>{pending ? 'Creating…' : 'Create focal person account'}</button>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {result && (
        <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
          Account created. Share these details: <b className="select-all font-mono">{result.email}</b> / <b className="select-all font-mono">{result.password}</b>
          <button className="btn-secondary btn-sm ml-2" onClick={() => downloadXlsx('focal-person-login.xlsx', [{ Email: result.email, Password: result.password, Role: 'Department focal person', Department: departmentName, University: universityName, 'Login URL': `${location.origin}/login` }])}>Download as Excel</button>
        </div>
      )}
    </div>
  );
}

export function CourseAssignments({ departmentId, courses }: { departmentId: string; courses: { id: string; code: string; title: string; assigned: boolean }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!courses.length) return <p className="text-sm text-slate-500">No courses exist yet.</p>;
  return (
    <ul className="space-y-2">
      {courses.map((c) => (
        <li key={c.id}>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" defaultChecked={c.assigned} disabled={pending}
              onChange={(e) => start(async () => { await setCourseDepartment(c.id, departmentId, e.target.checked); router.refresh(); })} />
            <span className="font-medium">{c.code}</span> {c.title}
          </label>
        </li>
      ))}
    </ul>
  );
}

export function DepartmentEditor({ id, name, code, program, programs }: { id: string; name: string; code: string; program: string; programs: readonly string[] }) {
  const [v, setV] = useState({ name, code, program });
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="grid items-end gap-3 md:grid-cols-4">
      <div><label className="label">Name</label><input className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></div>
      <div><label className="label">Code</label><input className="input" value={v.code} onChange={(e) => setV({ ...v, code: e.target.value })} /></div>
      <div>
        <label className="label">Programme</label>
        <select className="input" value={v.program} onChange={(e) => setV({ ...v, program: e.target.value })}>
          {programs.map((p) => <option key={p} value={p}>{p}</option>)}
          <option value="">Other</option>
        </select>
      </div>
      <div className="flex items-center gap-2">
        <button className="btn-secondary" disabled={pending} onClick={() => start(async () => { const r = await updateDepartment(id, v); setMsg(r.error ?? 'Saved.'); router.refresh(); })}>Save</button>
        {msg && <span className="text-sm text-slate-600">{msg}</span>}
      </div>
    </div>
  );
}
