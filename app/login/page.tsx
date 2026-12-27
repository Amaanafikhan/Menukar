'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn, signUp } from './actions';

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(mode: 'in' | 'up') {
    if (!email.includes('@')) { setError('Enter a valid email address.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setBusy(true); setError('');
    const { error } = mode === 'in' ? await signIn(email, password) : await signUp(email, password);
    setBusy(false);
    if (error) { setError(error); return; }
    router.push('/dashboard'); router.refresh();
  }

  return (
    <main style={{ maxWidth: 380, margin: '0 auto', padding: '80px 24px' }}>
      <h1 style={{ fontFamily: 'var(--display)', fontSize: 34, marginBottom: 6, fontWeight: 400 }}>
        Sign in
      </h1>
      <p style={{ fontSize: 13.5, color: 'var(--ink-3)', marginBottom: 20 }}>
        New here? Pick a password and use "Create account" below.
      </p>

      {error && <p className="err">{error}</p>}

      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" value={email} autoComplete="email"
               onChange={(e) => setEmail(e.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" type="password" value={password} autoComplete="current-password"
               onChange={(e) => setPassword(e.target.value)}
               onKeyDown={(e) => e.key === 'Enter' && submit('in')} />
      </div>

      <button className="btn wide" onClick={() => submit('in')} disabled={busy}>
        {busy ? 'Working…' : 'Sign in'}
      </button>
      <button className="btn wide ghost" style={{ marginTop: 8 }} onClick={() => submit('up')} disabled={busy}>
        {busy ? 'Working…' : 'Create account'}
      </button>
    </main>
  );
}
