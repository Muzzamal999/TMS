'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { downloadXlsx, parseSpreadsheet, type Row } from '@/lib/spreadsheet';

export type ImportResult = {
  ok: number;
  errors: string[];
  credentials?: Record<string, string>[];
};

type Props = {
  title: string;
  help?: React.ReactNode;
  templateName: string;
  template: Record<string, string>[];
  required: string[];
  /** rows are sent in chunks so long uploads don't hit serverless time limits */
  chunkSize?: number;
  action: (rows: Row[]) => Promise<ImportResult>;
  credentialsFileName?: string;
};

export function BulkImport({ title, help, templateName, template, required, chunkSize = 200, action, credentialsFileName }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null); setResult(null); setRows(null);
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    try {
      const parsed = await parseSpreadsheet(f);
      if (!parsed.length) throw new Error('The file has no data rows.');
      const missing = required.filter((c) => !(c in parsed[0]));
      if (missing.length) throw new Error(`Missing column(s): ${missing.join(', ')}. Download the template to see the expected headers.`);
      setRows(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  async function onImport() {
    if (!rows) return;
    setBusy(true); setError(null);
    const total: ImportResult = { ok: 0, errors: [], credentials: [] };
    try {
      for (let i = 0; i < rows.length; i += chunkSize) {
        setProgress(`Importing rows ${i + 1}–${Math.min(i + chunkSize, rows.length)} of ${rows.length}…`);
        const r = await action(rows.slice(i, i + chunkSize));
        total.ok += r.ok;
        total.errors.push(...r.errors.map((e) => e.replace(/^Row (\d+)/, (_, n) => `Row ${Number(n) + i}`)));
        if (r.credentials) total.credentials!.push(...r.credentials);
      }
      setResult(total);
      setRows(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false); setProgress(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold text-slate-900">{title}</h3>
        <button type="button" className="btn-secondary btn-sm" onClick={() => downloadXlsx(templateName, template, 'Template')}>
          Download Excel template
        </button>
      </div>
      {help && <div className="text-sm text-slate-600">{help}</div>}
      <label className="block cursor-pointer rounded-lg border-2 border-dashed border-slate-300 p-4 text-center text-sm text-slate-600 hover:border-brand-500">
        <input type="file" accept=".csv,.xlsx" className="hidden" onChange={onFile} />
        {fileName ? <>Selected: <b>{fileName}</b> (click to change)</> : <>Click to choose a <b>.xlsx</b> or <b>.csv</b> file</>}
      </label>
      {rows && (
        <div className="space-y-2">
          <p className="text-sm text-slate-600">{rows.length} rows found. Preview of the first 3:</p>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="table">
              <thead><tr>{Object.keys(rows[0]).map((k) => <th key={k}>{k}</th>)}</tr></thead>
              <tbody>
                {rows.slice(0, 3).map((r, i) => (
                  <tr key={i}>{Object.keys(rows[0]).map((k) => <td key={k} className="max-w-xs truncate">{r[k]}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <button type="button" className="btn-primary" onClick={onImport} disabled={busy}>{busy ? 'Importing…' : `Import ${rows.length} rows`}</button>
        </div>
      )}
      {progress && <p className="text-sm text-slate-600">{progress}</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {result && (
        <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-sm">
          <p className="font-medium text-emerald-700">{result.ok} row(s) imported.</p>
          {result.errors.length > 0 && (
            <details open={result.errors.length < 10}>
              <summary className="cursor-pointer text-red-700">{result.errors.length} row(s) skipped</summary>
              <ul className="mt-1 list-disc pl-5 text-red-700">{result.errors.slice(0, 200).map((e, i) => <li key={i}>{e}</li>)}</ul>
            </details>
          )}
          {result.credentials && result.credentials.length > 0 && (
            <div className="space-y-2">
              <p className="text-amber-800">Download the login details now. Passwords are not stored and cannot be shown again (you can reset them later).</p>
              <button type="button" className="btn-primary btn-sm" onClick={() => downloadXlsx(credentialsFileName ?? 'credentials.xlsx', result.credentials!, 'Credentials')}>
                Download credentials (Excel)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
