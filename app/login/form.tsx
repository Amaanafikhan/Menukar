'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn, signUp } from './actions';

const COPY = {
  new: {
    title: 'Create your free account',
    lead: 'For restaurant owners. Next, you name your restaurant and get your QR code.',
    button: 'Create account', busy: 'Creating your account…',
    ask: 'Already have an account?', other: 'Sign in', href: '/login',
  },
  back: {
    title: 'Welcome back',
    lead: 'Sign in to change your menu, prices and offers.',
    button: 'Sign in', busy: 'Signing in…',
    ask: 'New to Menukar?', other: 'Create a free account', href: '/login?new=1',
  },
};

export default function LoginForm({ mode }: { mode: 'new' | 'back' }) {
  const t = COPY[mode];
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.includes('@')) { setError('Enter a valid email address.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setBusy(true); setError('');
    const { error } = mode === 'new' ? await signUp(email, password) : await signIn(email, password);
    if (error) { setError(error); setBusy(false); return; }
    router.push('/dashboard'); router.refresh();
  }

  return (
    <main className="auth">
      <Link href="/" className="logo">MENUKAR</Link>
      <h1>{t.title}</h1>
      <p className="lead">{t.lead}</p>

      <form onSubmit={submit} noValidate>
        {error && <p className="err" role="alert">{error}</p>}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} autoComplete="email"
                 onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="password">{mode === 'new' ? 'Choose a password' : 'Password'}</label>
          <div className="pw">
            <input id="password" type={show ? 'text' : 'password'} value={password}
                   autoComplete={mode === 'new' ? 'new-password' : 'current-password'}
                   onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShow(!show)} aria-pressed={show}
                    aria-label="Show password">{show ? 'Hide' : 'Show'}</button>
          </div>
          {mode === 'new' && <small>At least 8 characters</small>}
        </div>
        <button className="btn wide" disabled={busy}>{busy ? t.busy : t.button}</button>
      </form>

      <p className="swap">{t.ask} <Link href={t.href}>{t.other}</Link></p>
      <p className="swap">Only looking? <Link href="/m/sample-menu">See a sample menu</Link></p>
    </main>
  );
}
