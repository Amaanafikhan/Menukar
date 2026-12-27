'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createAccount } from './actions';
import { slugify } from '@/lib/money';

export default function Setup() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function create() {
    const clean = name.trim();
    if (clean.length < 2) { setError('Enter your restaurant name.'); return; }

    setBusy(true); setError('');
    try {
      const { error } = await createAccount(clean, tagline.trim() || null);
      if (error) { setError(error); return; }

      router.push('/dashboard');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 420, margin: '0 auto', padding: '70px 24px' }}>
      <h1 style={{ fontFamily: 'var(--display)', fontSize: 34, marginBottom: 6, fontWeight: 400 }}>
        Name your restaurant
      </h1>
      <p style={{ fontSize: 13.5, color: 'var(--ink-3)', marginBottom: 22 }}>
        This becomes your menu address. You can change the name later.
      </p>

      {error && <p className="err">{error}</p>}

      <div className="field">
        <label htmlFor="rname">Restaurant name</label>
        <input id="rname" value={name} onChange={(e) => setName(e.target.value)} />
      </div>

      <div className="field">
        <label htmlFor="tag">Tagline (optional)</label>
        <input id="tag" value={tagline} placeholder="Since 1974"
               onChange={(e) => setTagline(e.target.value)} />
      </div>

      {name.trim().length > 1 && (
        <p className="hint" style={{ marginBottom: 14 }}>
          Menu address: /m/{slugify(name)}
        </p>
      )}

      <button className="btn wide" onClick={create} disabled={busy}>
        {busy ? 'Creating…' : 'Create my menu'}
      </button>
    </main>
  );
}
