import Link from 'next/link';

export default function Home() {
  return (
    <main style={{ maxWidth: 620, margin: '0 auto', padding: '80px 24px' }}>
      <p style={{ fontSize: 11, letterSpacing: '.24em', textTransform: 'uppercase',
                  color: 'var(--turmeric)', fontWeight: 700 }}>
        Menukar
      </p>
      <h1 style={{ fontFamily: 'var(--display)', fontSize: 54, lineHeight: .95,
                   margin: '10px 0 16px', fontWeight: 400 }}>
        Your menu, updated<br />from your phone.
      </h1>
      <p style={{ fontSize: 16, color: 'var(--ink-2)', lineHeight: 1.6, marginBottom: 28 }}>
        Print the QR once. Change prices, mark dishes sold out and run your own
        offers — customers see it the moment you save.
      </p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <Link href="/login?new=1" className="btn">Create my free menu</Link>
        <Link href="/m/sample-menu" className="btn ghost">See a sample menu</Link>
      </div>
      <p style={{ fontSize: 14.5, color: 'var(--ink-2)', marginTop: 18 }}>
        Already have an account? <Link href="/login" style={{ fontWeight: 700, textDecoration: 'underline' }}>Sign in</Link>
      </p>
    </main>
  );
}
