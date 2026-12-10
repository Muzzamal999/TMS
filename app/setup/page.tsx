import Link from 'next/link';
import { SetupForm } from './SetupForm';

export const dynamic = 'force-dynamic';

export default function SetupPage() {
  const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'SETUP_TOKEN']
    .filter((k) => !process.env[k]);
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-2 text-2xl font-semibold">First-time setup</h1>
      <p className="mb-6 text-sm text-slate-600">
        This creates the super admin account (<b>admin@gmail.com</b> / <b>admin123</b>) and loads the NSCT course with its
        sections, study guides and question bank. It is safe to run more than once: existing data is kept.
      </p>
      <ol className="mb-6 list-decimal space-y-1 pl-5 text-sm text-slate-600">
        <li>Run <code>supabase/schema.sql</code> in the Supabase SQL editor.</li>
        <li>Set the environment variables (see README).</li>
        <li>Enter your <code>SETUP_TOKEN</code> below and press Run setup.</li>
      </ol>
      {missing.length > 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Missing environment variables: <b>{missing.join(', ')}</b>. Add them (in <code>.env.local</code> or Vercel project settings) and reload.
        </div>
      ) : (
        <SetupForm />
      )}
      <p className="mt-6 text-sm"><Link className="link" href="/login">Go to sign in</Link></p>
    </main>
  );
}
