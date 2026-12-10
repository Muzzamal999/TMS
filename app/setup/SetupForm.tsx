'use client';

import { useState } from 'react';
import { runSetupStep } from './actions';

export function SetupForm() {
  const [token, setToken] = useState('');
  const [log, setLog] = useState<string[]>([]);
  const [progress, setProgress] = useState<{ step: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true); setError(null); setLog([]); setDone(false);
    let total = 1;
    const questionLines: string[] = [];
    for (let step = 0; step < total; step++) {
      setProgress({ step, total });
      let r = await runSetupStep(token, step);
      if (r.error && step > 0) r = await runSetupStep(token, step); // one retry for transient network errors
      total = r.totalSteps;
      if (step === 0) setLog((l) => [...l, ...r.log]);
      else questionLines.push(...r.log);
      if (r.error) { setError(`Step ${step + 1} of ${total}: ${r.error}`); setRunning(false); return; }
    }
    setLog((l) => [...l, `Loaded ${total - 1} question files.`, 'Setup complete. You can sign in now.']);
    setProgress({ step: total, total });
    setRunning(false); setDone(true);
  }

  const pct = progress ? Math.round((100 * progress.step) / progress.total) : 0;
  return (
    <form onSubmit={run} className="card space-y-4">
      <div>
        <label className="label" htmlFor="token">Setup token</label>
        <input id="token" type="password" required className="input" value={token} onChange={(e) => setToken(e.target.value)} />
      </div>
      <button className="btn-primary" disabled={running}>{running ? 'Running…' : done ? 'Run again' : 'Run setup'}</button>
      {progress && (
        <div className="space-y-1">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} /></div>
          <p className="text-xs text-slate-500">
            {progress.step === 0 ? 'Creating admin, course and sections…' : progress.step < progress.total ? `Loading questions ${progress.step}/${progress.total - 1}…` : 'Done.'}
          </p>
        </div>
      )}
      {log.length > 0 && (
        <ul className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
          {log.map((l, i) => <li key={i}>✓ {l}</li>)}
        </ul>
      )}
      {error && <p className="text-sm text-red-600">{error} You can press Run setup again; finished steps are skipped safely.</p>}
    </form>
  );
}
