'use server';

import { redirect } from 'next/navigation';
import { checkPassword, endSession, hashPassword, startSession } from '@/lib/auth';
import { pgCode, q } from '@/lib/db';

type Result = { error?: string };
const FAILED = 'Something went wrong. Please try again in a moment.';

function read(email: unknown, password: unknown) {
  const e = String(email ?? '').trim().toLowerCase();
  const p = String(password ?? '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 254) return { error: 'Enter a valid email address.' };
  if (p.length < 8 || p.length > 200) return { error: 'Password must be at least 8 characters.' };
  return { e, p };
}

export async function signUp(email: string, password: string): Promise<Result> {
  const v = read(email, password);
  if ('error' in v) return { error: v.error };
  try {
    const [user] = await q<{ id: string }>(
      'insert into users (email, password_hash) values ($1, $2) returning id', [v.e, await hashPassword(v.p)]);
    await startSession(user.id);
    return {};
  } catch (e) {
    if (pgCode(e) === '23505') return { error: 'This email already has an account. Sign in instead.' };
    console.error('[signUp]', e);
    return { error: FAILED };
  }
}

export async function signIn(email: string, password: string): Promise<Result> {
  const v = read(email, password);
  if ('error' in v) return { error: v.error };
  try {
    await q(`delete from login_failures where at < now() - interval '15 minutes'`);
    const [{ n }] = await q<{ n: number }>('select count(*)::int as n from login_failures where email = $1', [v.e]);
    if (n >= 8) return { error: 'Too many tries. Wait 15 minutes and try again.' };

    const [user] = await q<{ id: string; password_hash: string }>(
      'select id, password_hash from users where email = $1', [v.e]);
    if (!user || !(await checkPassword(v.p, user.password_hash))) {
      await q('insert into login_failures (email) values ($1)', [v.e]);
      return { error: 'Wrong email or password.' };
    }
    await q('delete from login_failures where email = $1', [v.e]);
    await startSession(user.id);
    return {};
  } catch (e) {
    console.error('[signIn]', e);
    return { error: FAILED };
  }
}

export async function signOut() {
  await endSession();
  redirect('/login');
}
