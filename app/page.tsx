import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/auth';
import { HOME_FOR } from '@/lib/types';

export default async function Home() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) redirect('/setup');
  const profile = await getProfile();
  if (!profile) redirect('/login');
  redirect(HOME_FOR[profile.role]);
}
