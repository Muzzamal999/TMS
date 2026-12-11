'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { SampleQuestionCard } from '@/components/SampleQuestionCard';
import { NSCT_QUESTION_FILES } from '@/data/nsct';

const TOTAL_QUESTIONS = NSCT_QUESTION_FILES.reduce((sum, f) => sum + f.questions.length, 0);

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) {
      setError(error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message);
      setBusy(false);
      return;
    }
    router.replace('/');
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-brand-700">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 md:px-8">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white font-bold text-brand-700">S</span>
            <span className="font-semibold text-white">Skill Prep</span>
          </div>
          <span lang="ar" dir="rtl" className="hidden text-base text-white/85 sm:block">
            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-12 md:px-8 md:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_440px] lg:items-start">
          <div>
            <p className="animate-fade-in-up text-sm font-bold uppercase tracking-wide text-brand-600">NSCT Prep · 2027</p>
            <h1 className="animate-fade-in-up delay-1 mt-3 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Skill Prep
              <br />
              <span className="text-brand-600">for NSCT test preparation</span>
            </h1>
            <p className="animate-fade-in-up delay-2 mt-4 max-w-xl text-base text-slate-600">
              Sign in to practise with original MCQs across all NSCT courses, take timed mock tests built to HEC&apos;s
              2027 pattern, write and get graded on Part B prompts, and track your progress by section, difficulty and
              topic.
            </p>
            <div className="animate-fade-in-up delay-2 mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-500">
              <span><strong className="text-slate-900">{TOTAL_QUESTIONS.toLocaleString()}</strong> practice MCQs</span>
              <span><strong className="text-slate-900">28</strong> NSCT courses</span>
              <span><strong className="text-slate-900">Part A + Part B</strong> coverage</span>
            </div>

            <form onSubmit={onSubmit} className="card animate-fade-in-up delay-3 mt-8 max-w-md space-y-4">
              <h2 className="text-base font-semibold text-slate-900">Sign in to your account</h2>
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" type="email" required autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="password">Password</label>
                <input id="password" type="password" required autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              {error && <p className="animate-fade-in text-sm text-red-600">{error}</p>}
              <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
              <p className="text-center text-xs text-slate-500">Students: use the email and default password shared by your department.</p>
            </form>
          </div>

          <div className="animate-fade-in-up delay-4">
            <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-400">Sample question from the question bank</p>
            <SampleQuestionCard />
          </div>
        </div>
      </main>
    </div>
  );
}
