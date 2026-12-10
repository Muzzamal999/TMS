import Link from 'next/link';
import { AnimatedNumber } from '@/components/AnimatedNumber';
import { COGNITIVE_LEVEL_LABEL, type CognitiveLevel } from '@/lib/types';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className = '' }: { title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {title && <h2 className="text-base font-semibold text-slate-900">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, pulse = false }: { label: string; value: React.ReactNode; hint?: string; pulse?: boolean }) {
  return (
    <div className="card card-hover">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">
        {pulse && (
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
          </span>
        )}
        {label}
      </div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
        {typeof value === 'number' ? <AnimatedNumber value={value} /> : value}
      </div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

export function Badge({ children, tone = 'slate' }: { children: React.ReactNode; tone?: 'slate' | 'green' | 'amber' | 'red' | 'brand' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-100 text-emerald-800',
    amber: 'bg-amber-100 text-amber-800',
    red: 'bg-red-100 text-red-800',
    brand: 'bg-brand-100 text-brand-700',
  };
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function scoreTone(score: number | null | undefined): 'slate' | 'green' | 'amber' | 'red' {
  if (score == null) return 'slate';
  if (score >= 70) return 'green';
  if (score >= 50) return 'amber';
  return 'red';
}

export function ScoreBadge({ score }: { score: number | null | undefined }) {
  return <Badge tone={scoreTone(score)}>{score == null ? '–' : `${Number(score).toFixed(0)}%`}</Badge>;
}

export function DifficultyBadge({ d }: { d: string | null }) {
  if (!d) return <Badge>Mixed</Badge>;
  const tone = d === 'easy' ? 'green' : d === 'medium' ? 'amber' : 'red';
  return <Badge tone={tone}>{d[0].toUpperCase() + d.slice(1)}</Badge>;
}

export function CognitiveBadge({ l }: { l: string | null }) {
  if (!l || !(l in COGNITIVE_LEVEL_LABEL)) return <Badge>–</Badge>;
  return <Badge tone="brand">{l} · {COGNITIVE_LEVEL_LABEL[l as CognitiveLevel]}</Badge>;
}

export function ProgressBar({ value, className = '' }: { value: number | null; className?: string }) {
  const v = Math.max(0, Math.min(100, value ?? 0));
  const color = value == null ? 'bg-slate-300' : v >= 70 ? 'bg-emerald-500' : v >= 50 ? 'bg-amber-500' : 'bg-red-500';
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-100 ${className}`}>
      <div className={`h-full rounded-full transition-all duration-700 ease-out ${color}`} style={{ width: `${v}%` }} />
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</div>;
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'error' | 'success'; children: React.ReactNode }) {
  const tones = {
    info: 'border-brand-100 bg-brand-50 text-brand-700',
    warn: 'border-amber-200 bg-amber-50 text-amber-800',
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  };
  return <div className={`animate-fade-in-up rounded-lg border px-4 py-3 text-sm ${tones[tone]}`}>{children}</div>;
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="mb-3 inline-block text-sm text-slate-500 hover:text-slate-800">← {children}</Link>;
}

export function pct(correct: number, total: number): number | null {
  return total > 0 ? Math.round((100 * correct) / total) : null;
}

export function fmtDate(d: string | null | undefined, withTime = false): string {
  if (!d) return '–';
  const date = new Date(d);
  return withTime
    ? date.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
