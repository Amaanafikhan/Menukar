'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { askReset } from '../login/actions';

export default function Forgot() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    const { error } = await askReset(email);
    setBusy(false);
    if (error) setError(error); else setSent(true);
  }

  return (
    <main className="auth">
      <title>Forgot password | Menukar</title>
      <Link href="/" className="logo">MENUKAR</Link>
      {sent ? (
        <div role="status">
          <h1>Check your email</h1>
          <p className="lead">
            If {email.trim()} has a Menukar account, a reset link is on its way. It works for
            30 minutes. Look in your spam folder too.
          </p>
        </div>
      ) : (
        <>
          <h1>Forgot your password?</h1>
          <p className="lead">Enter your email and we will send you a link to choose a new one.</p>
          <form onSubmit={submit} noValidate>
            {error && <p className="err" role="alert">{error}</p>}
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" type="email" value={email} autoComplete="email"
                     onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button className="btn wide" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
          </form>
        </>
      )}
      <p className="swap"><Link href="/login">Back to sign in</Link></p>
    </main>
  );
}
