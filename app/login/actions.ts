'use server';

import { randomBytes } from 'node:crypto';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { checkPassword, endSession, hashPassword, sha, startSession, tooMany } from '@/lib/auth';
import { pgCode, q, tx } from '@/lib/db';
import { mailReady, sendMail, siteUrl } from '@/lib/mail';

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
    if (await tooMany('signup', 10)) return { error: 'Too many new accounts from here. Try again in an hour.' };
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

export async function askReset(email: string): Promise<Result> {
  const v = read(email, 'not-used-here');
  if ('error' in v) return { error: v.error };
  if (!mailReady()) return { error: 'Reset emails are not switched on yet. Please contact Menukar.' };
  try {
    if (await tooMany('reset', 10)) return { error: 'Too many requests. Try again in an hour.' };
  } catch (e) {
    console.error('[askReset]', e);
    return { error: FAILED };
  }
  // The answer is the same, and just as quick, whether or not the account
  // exists, so this page cannot be used to find out who has one.
  after(async () => {
    try {
      const [user] = await q<{ id: string }>(
        `select id from users u where email = $1 and
           (select count(*) from password_resets r where r.user_id = u.id
             and r.created_at > now() - interval '1 hour') < 3`, [v.e]);
      if (!user) return;
      const token = randomBytes(32).toString('base64url');
      await q(`insert into password_resets (token_hash, user_id, expires_at)
               values ($1, $2, now() + interval '30 minutes')`, [sha(token), user.id]);
      await sendMail(v.e, 'Reset your Menukar password',
        `Someone asked to reset the password for this Menukar account.\n\n` +
        `Choose a new password here:\n${siteUrl()}/reset#${token}\n\n` +
        `The link works once and stops after 30 minutes. If this was not you, ignore this email and nothing will change.\n`);
    } catch (e) {
      console.error('[askReset email]', e);
    }
  });
  return {};
}

export async function resetPassword(token: string, password: string): Promise<Result> {
  const p = String(password ?? '');
  if (p.length < 8 || p.length > 200) return { error: 'Password must be at least 8 characters.' };
  try {
    const hash = await hashPassword(p);
    const userId = await tx(async (c) => {
      const used = await c.query<{ user_id: string }>(
        `update password_resets set expires_at = 'epoch' where token_hash = $1 and expires_at > now() returning user_id`, [sha(String(token))]);
      const id = used.rows[0]?.user_id;
      if (!id) return null;
      const u = await c.query<{ email: string }>(
        'update users set password_hash = $2 where id = $1 returning email', [id, hash]);
      // sign out every device and cancel other links, in case someone else had access
      await c.query('delete from sessions where user_id = $1', [id]);
      // used links are kept for a day, so the hourly email limit still counts them
      await c.query(`update password_resets set expires_at = 'epoch' where user_id = $1`, [id]);
      await c.query(`delete from password_resets where created_at < now() - interval '1 day'`);
      await c.query('delete from login_failures where email = $1', [u.rows[0].email]);
      return id;
    });
    if (!userId) return { error: 'This link has expired or was already used. Ask for a new one.' };
    await startSession(userId);
    return {};
  } catch (e) {
    console.error('[resetPassword]', e);
    return { error: FAILED };
  }
}
