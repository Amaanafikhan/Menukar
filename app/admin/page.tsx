import { currentUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function Admin() {
  const user = await currentUser();
  if (!user) redirect('/login');

  // grant access with: insert into platform_admins (user_id) values ('<uuid>');
  // run from the Neon SQL editor: there is no self-service path on purpose
  const [admin] = await q('select 1 from platform_admins where user_id = $1', [user.id]);
  if (!admin) redirect('/dashboard');

  const [accounts, restaurants] = await Promise.all([
    q<{ id: string; name: string; kind: string; is_suspended: boolean; created_at: Date }>(
      'select id, name, kind, is_suspended, created_at from accounts order by created_at desc'),
    q<{ id: string; account_id: string; name: string; slug: string; is_open: boolean }>(
      'select id, account_id, name, slug, is_open from restaurants order by created_at desc'),
  ]);

  const outletsByAccount = new Map<string, typeof restaurants>();
  for (const r of restaurants) {
    const list = outletsByAccount.get(r.account_id) ?? [];
    list.push(r);
    outletsByAccount.set(r.account_id, list);
  }

  return (
    <main style={{ maxWidth: 900, margin: '0 auto', padding: '40px 24px' }}>
      <h1 style={{ fontFamily: 'var(--display)', fontSize: 28, marginBottom: 4, fontWeight: 400 }}>
        Platform admin
      </h1>
      <p style={{ fontSize: 13, color: 'var(--ink-3)', marginBottom: 28 }}>
        {accounts.length} accounts · {restaurants.length} outlets
      </p>

      {accounts.map((a) => (
        <section key={a.id} style={{ border: '1px solid var(--edge)', borderRadius: 8, padding: 16, marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <strong>{a.name}</strong>
            <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>
              {a.kind} · {a.is_suspended ? 'suspended' : 'active'} · {new Date(a.created_at).toLocaleDateString()}
            </span>
          </div>
          <ul style={{ marginTop: 8, paddingLeft: 18, fontSize: 13.5 }}>
            {(outletsByAccount.get(a.id) ?? []).map((o) => (
              <li key={o.id}>
                <a href={`/m/${o.slug}`} target="_blank" rel="noreferrer">{o.name}</a>
                {' — '}
                <span style={{ color: 'var(--ink-3)' }}>{o.is_open ? 'open' : 'closed'}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
