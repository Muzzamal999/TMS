// Usage: npm run seed   (reads .env.local / .env)
import { config } from 'dotenv';
config({ path: '.env.local' });
config();
import { createClient } from '@supabase/supabase-js';
import { seedNsct } from '../lib/seed';

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local');
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  await seedNsct(db, (l: string) => console.log('•', l));
  console.log('Done.');
}
main().catch((e) => { console.error(e); process.exit(1); });
