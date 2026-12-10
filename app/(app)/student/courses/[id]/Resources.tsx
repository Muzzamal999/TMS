'use client';

import { useState } from 'react';
import { Badge, Empty } from '@/components/ui';

type R = { id: string; title: string; kind: string; url: string | null; content: string | null; section_id: string | null };

export function Resources({ resources, sections }: { resources: R[]; sections: { id: string; name: string }[] }) {
  const [section, setSection] = useState<string>('general');
  const [open, setOpen] = useState<string | null>(null);
  if (!resources.length) return <Empty>No resources yet.</Empty>;
  const list = resources.filter((r) => (section === 'general' ? !r.section_id : section === 'all' ? true : r.section_id === section));
  return (
    <div className="space-y-3">
      <select className="input max-w-sm" value={section} onChange={(e) => setSection(e.target.value)}>
        <option value="general">General course resources</option>
        <option value="all">All resources</option>
        {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      {list.length === 0 && <Empty>No resources for this section yet.</Empty>}
      <ul className="space-y-2">
        {list.map((r) => (
          <li key={r.id} className="rounded-lg border border-slate-200 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge tone={r.kind === 'note' ? 'brand' : 'slate'}>{r.kind.toUpperCase()}</Badge>
                <span className="font-medium">{r.title}</span>
              </div>
              <div className="flex gap-2">
                {r.content && <button className="btn-secondary btn-sm" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Hide' : 'Read'}</button>}
                {r.url && <a className="btn-secondary btn-sm" href={r.url} target="_blank" rel="noreferrer">Open ↗</a>}
              </div>
            </div>
            {open === r.id && r.content && <div className="mt-3 whitespace-pre-wrap rounded-md bg-slate-50 p-3 text-sm text-slate-700">{r.content}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
