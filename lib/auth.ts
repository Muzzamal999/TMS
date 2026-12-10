import { redirect } from 'next/navigation';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import type { Profile, Role } from '@/lib/types';
import { HOME_FOR } from '@/lib/types';

/** The signed-in user's profile, or null. Cached per request. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, university_id, department_id, course_section_id, roll_no, must_change_password')
    .eq('id', user.id)
    .single();
  return (data as Profile) ?? null;
});

/** Use at the top of a page or server action. Redirects if the role does not match. */
export async function requireRole(...roles: Role[]): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) redirect('/login');
  if (roles.length && !roles.includes(profile.role)) redirect(HOME_FOR[profile.role]);
  return profile;
}

/** For server actions: throws instead of redirecting. */
export async function assertRole(...roles: Role[]): Promise<Profile> {
  const profile = await getProfile();
  if (!profile || (roles.length && !roles.includes(profile.role))) {
    throw new Error('You do not have permission to do this.');
  }
  return profile;
}
