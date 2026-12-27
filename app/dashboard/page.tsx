import { currentUser } from '@/lib/auth';
import { loadMenu, q, TODAY } from '@/lib/db';
import { redirect } from 'next/navigation';
import Setup from './setup';
import MenuManager from './menu-manager';
import QrPanel from './qr-panel';
import AddOutlet from './add-outlet';
import { signOut } from '../login/actions';

export const dynamic = 'force-dynamic';

export default async function Dashboard({
  searchParams,
}: { searchParams: Promise<{ outlet?: string }> }) {
  const { outlet } = await searchParams;
  const user = await currentUser();
  if (!user) redirect('/login');

  // a user can belong to several accounts (rare, but e.g. a manager helping
  // out two separate hotels); take the first membership for now
  const [membership] = await q<{ account_id: string }>(
    'select account_id from memberships where user_id = $1 order by created_at limit 1', [user.id]);
  if (!membership) return <Setup />;

  // an account owning multiple outlets (a hotel's several shops) lists them
  // all here; ?outlet= picks which one this page is scoped to
  const outlets = await q<{ id: string; name: string; slug: string }>(
    'select id, name, slug from restaurants where account_id = $1 order by created_at', [membership.account_id]);
  if (outlets.length === 0) return <Setup />;

  const restaurant = outlets.find((o) => o.slug === outlet) ?? outlets[0];
  const { categories, items, banners } = await loadMenu(restaurant.id);
  const [scan] = await q<{ count: number }>(
    `select count from scans where restaurant_id = $1 and day = ${TODAY}`, [restaurant.id]);

  const live = items.filter((i) => i.is_available).length;
  const out = items.length - live;

  return (
    <>
      <header className="bar">
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, minWidth: 0 }}>
          <span className="logo">MENUKAR</span>
          <span className="crumb">{restaurant.name}</span>
        </div>
        {outlets.length > 1 && (
          <nav style={{ display: 'flex', gap: 8 }}>
            {outlets.map((o) => (
              <a key={o.id} href={`/dashboard?outlet=${o.slug}`}
                 style={{ fontSize: 13, fontWeight: o.id === restaurant.id ? 700 : 400,
                          textDecoration: o.id === restaurant.id ? 'underline' : 'none' }}>
                {o.name}
              </a>
            ))}
          </nav>
        )}
        <span className="live"><i className="pulse" /> Menu is live</span>
        <form action={signOut}><button className="btn ghost">Sign out</button></form>
      </header>

      <div className="wrap">
        <div>
          <div className="stats">
            <div className="stat hero"><b>{scan?.count ?? 0}</b><p>Scans today</p></div>
            <div className="stat"><b>{live}</b><p>Items live</p></div>
            <div className="stat"><b>{out}</b><p>Sold out</p></div>
          </div>

          <MenuManager
            restaurantId={restaurant.id}
            categories={categories}
            items={items}
          />
        </div>

        <aside>
          <QrPanel
            slug={restaurant.slug}
            restaurantId={restaurant.id}
            banners={banners}
          />
          <AddOutlet accountId={membership.account_id} />
        </aside>
      </div>
    </>
  );
}
