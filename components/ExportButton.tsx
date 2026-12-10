'use client';

import { downloadXlsx } from '@/lib/spreadsheet';

export function ExportButton({ rows, filename, label = 'Export to Excel' }: { rows: Record<string, unknown>[]; filename: string; label?: string }) {
  return (
    <button type="button" className="btn-secondary btn-sm" disabled={!rows.length} onClick={() => downloadXlsx(filename, rows)}>
      {label}
    </button>
  );
}
