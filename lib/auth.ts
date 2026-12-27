import 'server-only';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { q } from './db';

const COOKIE = 'menukar_session';
const DAYS = 30;
const derive = promisify(scrypt) as (p: string, salt: Buffer, len: number) => Promise<Buffer>;
const sha = (t: string) => createHash('sha256').update(t).digest('hex');

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await derive(password, salt, 64)).toString('hex')}`;
}

export async function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split(':').map((h) => Buffer.from(h, 'hex'));
  return timingSafeEqual(key, await derive(password, salt, 64));
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString('base64url');
  await q('delete from sessions where expires_at < now()');
  await q(`insert into sessions (token_hash, user_id, expires_at)
           values ($1, $2, now() + make_interval(days => $3))`, [sha(token), userId, DAYS]);
  cookies().set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: DAYS * 86400,
    secure: process.env.NODE_ENV === 'production',
  });
}

export async function endSession() {
  const token = cookies().get(COOKIE)?.value;
  if (token) await q('delete from sessions where token_hash = $1', [sha(token)]);
  cookies().delete(COOKIE);
}

export async function currentUser() {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  const [user] = await q<{ id: string; email: string }>(
    `select u.id, u.email from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`, [sha(token)]);
  return user ?? null;
}
