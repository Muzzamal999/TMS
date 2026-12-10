'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

export async function changePassword(_: unknown, form: FormData): Promise<{ ok?: string; error?: string }> {
  const password = String(form.get('password') ?? '');
  const confirm = String(form.get('confirm') ?? '');
  if (password.length < 8) return { error: 'Use at least 8 characters.' };
  if (password !== confirm) return { error: 'The two passwords do not match.' };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not signed in.' };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.message };
  await supabase.from('profiles').update({ must_change_password: false }).eq('id', user.id);
  revalidatePath('/', 'layout');
  return { ok: 'Password changed.' };
}

export async function updateName(_: unknown, form: FormData): Promise<{ ok?: string; error?: string }> {
  const full_name = String(form.get('full_name') ?? '').trim();
  if (!full_name) return { error: 'Name is required.' };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not signed in.' };
  const { error } = await supabase.from('profiles').update({ full_name }).eq('id', user.id);
  return error ? { error: error.message } : { ok: 'Saved.' };
}
