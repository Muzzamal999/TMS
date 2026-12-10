'use client';

import { useActionState } from 'react';
import { changePassword, updateName } from '@/app/actions/auth';

type S = { ok?: string; error?: string };

export function AccountForms({ name }: { name: string }) {
  const [nameState, nameAction, namePending] = useActionState<S, FormData>(updateName, {});
  const [pwState, pwAction, pwPending] = useActionState<S, FormData>(changePassword, {});
  return (
    <div className="space-y-8">
      <form action={nameAction} className="space-y-3">
        <h2 className="font-semibold">Profile</h2>
        <div>
          <label className="label">Full name</label>
          <input name="full_name" defaultValue={name} className="input" required />
        </div>
        <button className="btn-secondary" disabled={namePending}>Save name</button>
        {nameState.ok && <p className="text-sm text-emerald-700">{nameState.ok}</p>}
        {nameState.error && <p className="text-sm text-red-600">{nameState.error}</p>}
      </form>
      <form action={pwAction} className="space-y-3">
        <h2 className="font-semibold">Change password</h2>
        <div>
          <label className="label">New password</label>
          <input name="password" type="password" minLength={8} className="input" required autoComplete="new-password" />
        </div>
        <div>
          <label className="label">Repeat new password</label>
          <input name="confirm" type="password" minLength={8} className="input" required autoComplete="new-password" />
        </div>
        <button className="btn-primary" disabled={pwPending}>Change password</button>
        {pwState.ok && <p className="text-sm text-emerald-700">{pwState.ok}</p>}
        {pwState.error && <p className="text-sm text-red-600">{pwState.error}</p>}
      </form>
    </div>
  );
}
