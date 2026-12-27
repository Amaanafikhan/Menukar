'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createOutlet } from './actions';

export default function AddOutlet({ accountId }: { accountId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function create() {
    const clean = name.trim();
    if (clean.length < 2) { setError('Enter a name for the new outlet.'); return; }
    setBusy(true); setError('');

    const { slug, error } = await createOutlet(accountId, clean);
    if (error || !slug) { setError(error ?? 'Could not create the outlet.'); setBusy(false); return; }

    setBusy(false); setOpen(false); setName('');
    router.push(`/dashboard?outlet=${slug}`);
    router.refresh();
  }

  if (!open) {
    return (
      <button className="btn ghost wide" onClick={() => setOpen(true)}>
        + Add another outlet
      </button>
    );
  }

  return (
    <div className="card pad">
      {error && <p className="err">{error}</p>}
      <div className="field">
        <label htmlFor="outlet-name">Outlet name</label>
        <input id="outlet-name" value={name} autoFocus
               onChange={(e) => setName(e.target.value)} />
      </div>
      <button className="btn" onClick={create} disabled={busy}>
        {busy ? 'Creating…' : 'Create outlet'}
      </button>
      <button className="btn ghost" style={{ marginLeft: 8 }} onClick={() => setOpen(false)}>
        Cancel
      </button>
    </div>
  );
}
