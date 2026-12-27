'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { resetPassword } from '../login/actions';
import PasswordField from '../login/password-field';

export default function Reset() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setBusy(true); setError('');
    // the token sits after # in the link, so it never reaches server logs
    const { error } = await resetPassword(window.location.hash.slice(1), password);
    if (error) { setError(error); setBusy(false); return; }
    router.replace('/dashboard'); router.refresh();
  }

  return (
    <main className="auth">
      <title>New password | Menukar</title>
      <Link href="/" className="logo">MENUKAR</Link>
      <h1>Choose a new password</h1>
      <p className="lead">This also signs you out on every other device.</p>
      <form onSubmit={submit} noValidate>
        {error && <p className="err" role="alert">{error}</p>}
        <PasswordField label="New password" value={password} onChange={setPassword} isNew />
        <button className="btn wide" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
      </form>
      <p className="swap"><Link href="/forgot">Ask for a new link</Link></p>
    </main>
  );
}
