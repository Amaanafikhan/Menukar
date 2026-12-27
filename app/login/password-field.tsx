'use client';

import { useState } from 'react';

export default function PasswordField({ label, value, onChange, isNew }: {
  label: string; value: string; onChange: (v: string) => void; isNew: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label htmlFor="password">{label}</label>
      <div className="pw">
        <input id="password" type={show ? 'text' : 'password'} value={value}
               autoComplete={isNew ? 'new-password' : 'current-password'}
               onChange={(e) => onChange(e.target.value)} />
        <button type="button" onClick={() => setShow(!show)} aria-pressed={show}
                aria-label="Show password">{show ? 'Hide' : 'Show'}</button>
      </div>
      {isNew && <small>At least 8 characters</small>}
    </div>
  );
}
