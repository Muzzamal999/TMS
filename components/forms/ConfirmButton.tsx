'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';

/** Two-step button for destructive actions (no browser dialogs). */
export function ConfirmButton({ onConfirm, label = 'Delete', confirmLabel = 'Confirm delete', className = 'btn-secondary btn-sm text-red-600' }: {
  onConfirm: () => Promise<{ error?: string } | void>;
  label?: string; confirmLabel?: string; className?: string;
}) {
  const [stage, setStage] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!stage) return <button type="button" className={className} onClick={() => setStage(true)}>{label}</button>;
  return (
    <span className="inline-flex animate-fade-in-up flex-wrap items-center gap-1">
      <button type="button" className="btn-danger btn-sm" disabled={pending}
        onClick={() => start(async () => {
          const r = await onConfirm();
          if (r && r.error) setErr(r.error); else { setStage(false); router.refresh(); }
        })}>{pending ? '…' : confirmLabel}</button>
      <button type="button" className="btn-secondary btn-sm" onClick={() => setStage(false)}>Cancel</button>
      {err && <span className="animate-fade-in text-xs text-red-600">{err}</span>}
    </span>
  );
}
