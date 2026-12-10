'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { SEED_STEPS, seedBase, seedQuestionFile } from '@/lib/seed';

export type StepResult = { log: string[]; totalSteps: number; error?: string };

/**
 * One setup step per call so no single request runs long on serverless hosting.
 * Step 0: admin, course, sections, resources, prompt tasks. Steps 1..N: one question file each.
 */
export async function runSetupStep(token: string, step: number): Promise<StepResult> {
  const expected = process.env.SETUP_TOKEN;
  if (!expected) return { log: [], totalSteps: SEED_STEPS, error: 'SETUP_TOKEN is not set in the environment variables.' };
  if (token !== expected) return { log: [], totalSteps: SEED_STEPS, error: 'Wrong setup token.' };
  if (!Number.isInteger(step) || step < 0 || step >= SEED_STEPS) return { log: [], totalSteps: SEED_STEPS, error: 'Invalid step.' };
  const log: string[] = [];
  try {
    const db = createAdminClient();
    if (step === 0) await seedBase(db, (l) => log.push(l));
    else await seedQuestionFile(db, step - 1, (l) => log.push(l));
    return { log, totalSteps: SEED_STEPS };
  } catch (e) {
    return { log, totalSteps: SEED_STEPS, error: e instanceof Error ? e.message : String(e) };
  }
}
