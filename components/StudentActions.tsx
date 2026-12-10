'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { deleteUser, resetPassword } from '@/app/actions/users';

export function StudentActions({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        className="btn-secondary btn-sm" disabled={pending}
        onClick={() => start(async () => {
          const r = await resetPassword(id);
          setMsg(r.error ? r.error : `New password: ${r.password}`);
        })}
      >Reset password</button>
      {!confirming ? (
        <button className="btn-secondary btn-sm text-red-600" disabled={pending} onClick={() => setConfirming(true)}>Delete</button>
      ) : (
        <>
          <button className="btn-danger btn-sm" disabled={pending}
            onClick={() => start(async () => {
              const r = await deleteUser(id);
              if (r.error) setMsg(r.error); else router.refresh();
              setConfirming(false);
            })}
          >Delete {name}?</button>
          <button className="btn-secondary btn-sm" onClick={() => setConfirming(false)}>Cancel</button>
        </>
      )}
      {msg && <span className="w-full text-xs font-mono text-slate-700 select-all">{msg}</span>}
    </div>
  );
}
