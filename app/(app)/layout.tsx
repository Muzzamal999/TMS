import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { ROLE_LABEL, type Role } from '@/lib/types';
import { NavLinks } from '@/components/NavLinks';
import { PageTransition } from '@/components/PageTransition';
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
  university_admin: [
    { href: '/university-admin', label: 'Overview', exact: true },
    { href: '/university-admin/departments', label: 'Departments' },
    { href: '/account', label: 'My account' },
  ],
  university_focal: [
    { href: '/university-focal', label: 'Overview', exact: true },
    { href: '/account', label: 'My account' },
  ],
  hod: [
    { href: '/hod', label: 'Overview', exact: true },
    { href: '/account', label: 'My account' },
  ],
  dept_focal: [
    { href: '/focal', label: 'Department overview', exact: true },
    { href: '/focal/students', label: 'Students' },
    { href: '/focal/register', label: 'Register students' },
    { href: '/focal/courses', label: 'Department courses' },
    { href: '/grading', label: 'Part B grading' },
    { href: '/account', label: 'My account' },
  ],
  teacher: [
    { href: '/teacher', label: 'My subject', exact: true },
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
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-brand-700">
        <div className="mx-auto flex h-16 max-w-[90rem] flex-wrap items-center gap-4 px-4 py-2 md:flex-nowrap md:px-8 md:py-0">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-white font-bold text-brand-700">S</span>
            <span className="hidden font-semibold text-white sm:inline">Skill Prep</span>
          </Link>
          <NavLinks items={NAV[profile.role]} />
          <span lang="ar" dir="rtl" className="hidden shrink-0 text-base text-white/85 2xl:block">
            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
          </span>
          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden text-right text-xs text-white/75 md:block">
              <div className="truncate font-medium text-white">{profile.full_name || profile.email}</div>
              <div className="truncate">{ROLE_LABEL[profile.role]}</div>
            </div>
            <form action={signOut}>
              <button className="btn bg-white text-brand-700 hover:bg-white/90 btn-sm">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[90rem] px-4 py-6 md:px-8 md:py-8">
        {profile.must_change_password && (
          <div className="mb-6 animate-fade-in-up rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            You are using a default password. <Link href="/account" className="font-semibold underline">Change it now</Link>.
          </div>
        )}
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
