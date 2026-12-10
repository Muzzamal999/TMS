'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { downloadXlsx } from '@/lib/spreadsheet';

type Props = {
  scopeId: string;
  action: (scopeId: string, full_name: string, email: string) => Promise<{ password?: string; error?: string }>;
  roleLabel: string;
  buttonLabel: string;
  extraXlsxFields?: Record<string, string>;
};

export function CreateAccountForm({ scopeId, action, roleLabel, buttonLabel, extraXlsxFields = {} }: Props) {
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
          const r = await action(scopeId, name, email);
          if (r.error) setError(r.error);
          else { setResult({ email: email.trim().toLowerCase(), password: r.password! }); setName(''); setEmail(''); router.refresh(); }
        })}>{pending ? 'Creating…' : buttonLabel}</button>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {result && (
        <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
          Account created. Share these details: <b className="select-all font-mono">{result.email}</b> / <b className="select-all font-mono">{result.password}</b>
          <button className="btn-secondary btn-sm ml-2" onClick={() => downloadXlsx(`${roleLabel.toLowerCase().replace(/\s+/g, '-')}-login.xlsx`,
            [{ Email: result.email, Password: result.password, Role: roleLabel, ...extraXlsxFields, 'Login URL': `${location.origin}/login` }])}>Download as Excel</button>
        </div>
      )}
    </div>
  );
}
