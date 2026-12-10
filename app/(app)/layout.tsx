import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { ROLE_LABEL, type Role } from '@/lib/types';
import { NavLinks } from '@/components/NavLinks';
import { signOut } from '@/app/actions/auth';

const NAV: Record<Role, { href: string; label: string; exact?: boolean }[]> = {
  super_admin: [
    { href: '/admin', label: 'Overview', exact: true },
    { href: '/admin/institutions', label: 'Universities & departments' },
    { href: '/admin/courses', label: 'Courses & question bank' },
    { href: '/admin/students', label: 'All students' },
    { href: '/grading', label: 'Part B grading' },
    { href: '/account', label: 'My account' },
  ],
  focal_person: [
    { href: '/focal', label: 'Department overview', exact: true },
    { href: '/focal/students', label: 'Students' },
    { href: '/focal/register', label: 'Register students' },
    { href: '/grading', label: 'Part B grading' },
    { href: '/account', label: 'My account' },
  ],
  student: [
    { href: '/student', label: 'Dashboard', exact: true },
    { href: '/student/prompt-writing', label: 'Part B: prompt writing' },
    { href: '/student/progress', label: 'My progress' },
    { href: '/student/history', label: 'Test history' },
    { href: '/account', label: 'My account' },
  ],
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireRole();
  return (
    <div className="min-h-screen md:flex">
      <aside className="border-b border-slate-200 bg-white p-4 md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:border-r md:border-b-0">
        <Link href="/" className="mb-4 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 font-bold text-white">U</span>
          <span className="font-semibold text-slate-900">University LMS</span>
        </Link>
        <NavLinks items={NAV[profile.role]} />
        <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <div className="truncate font-medium text-slate-700">{profile.full_name || profile.email}</div>
          <div className="truncate">{profile.email}</div>
          <div className="mb-2">{ROLE_LABEL[profile.role]}</div>
          <form action={signOut}><button className="btn-secondary btn-sm">Sign out</button></form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        {profile.must_change_password && (
          <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            You are using a default password. <Link href="/account" className="font-semibold underline">Change it now</Link>.
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
