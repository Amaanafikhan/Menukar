import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { loadMenu, q } from '@/lib/db';
import { toRupees } from '@/lib/money';
import ScanPing from './scan-ping';
import './menu.css';

// Served from cache for speed. Owner actions refresh this page the moment they
// save, and it also refreshes itself every minute as a safety net.
export const revalidate = 60;

type Restaurant = {
  id: string; name: string; tagline: string | null; phone: string | null;
  template: string; is_open: boolean;
};

const find = async (slug: string) =>
  (await q<Restaurant>(
    'select id, name, tagline, phone, template, is_open from restaurants where slug = $1', [slug]))[0];

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const r = await find((await params).slug);
  return { title: r ? `${r.name} — Menu` : 'Menu', description: r?.tagline ?? undefined };
}

export default async function PublicMenu({ params }: { params: Promise<{ slug: string }> }) {
  const restaurant = await find((await params).slug);
  if (!restaurant) notFound();

  const { categories, items, banners: all } = await loadMenu(restaurant.id);
  const banners = all.filter((b) => b.is_active);

  const theme = restaurant.template === 'slate' ? 'phone t-slate' : 'phone';

  return (
    <div className="stage">
      <ScanPing restaurantId={restaurant.id} />

      <div className={theme}>
        <header className="top">
          {restaurant.tagline && <p className="est">{restaurant.tagline}</p>}
          <h1 className="brand">{restaurant.name}</h1>
          <div className="meta">
            <span>
              <i className={restaurant.is_open ? 'dot-live' : 'dot-off'} />
              {restaurant.is_open ? 'Open now' : 'Closed'}
            </span>
            {restaurant.phone && <span>{restaurant.phone}</span>}
          </div>
        </header>

        {banners.length > 0 && (
          <section className="promo" aria-label="Today at the restaurant">
            <p className="promo-label">Today</p>
            <div className="promo-rail">
              {banners.map((b) => (
                <article key={b.id} className={`banner b${b.style}`}>
                  <h4>{b.title}</h4>
                  {b.subtitle && <p>{b.subtitle}</p>}
                </article>
              ))}
            </div>
          </section>
        )}

        <main className="sheet">
          {categories.map((cat) => {
            const rows = items.filter((i) => i.category_id === cat.id);
            if (rows.length === 0) return null;
            return (
              <section key={cat.id}>
                <div className="sec-head">
                  <h3>{cat.name}</h3><i />
                  {cat.note && <em>{cat.note}</em>}
                </div>
                {rows.map((item) => (
                  <div key={item.id} className={`item${item.is_available ? '' : ' out'}`}>
                    <span className={`mark ${item.is_veg ? 'veg' : 'non'}`}
                          aria-label={item.is_veg ? 'Vegetarian' : 'Non-vegetarian'} />
                    <div className="item-body">
                      <p className="item-name">
                        {item.name}
                        {!item.is_available && <span className="stamp">Sold out</span>}
                      </p>
                      {item.description && <p className="item-desc">{item.description}</p>}
                    </div>
                    <p className="price">₹{toRupees(item.price_paise)}</p>
                  </div>
                ))}
              </section>
            );
          })}

          {items.length === 0 && (
            <p className="empty-menu">This menu is being set up.</p>
          )}
        </main>

        <footer className="foot">
          <p><strong>Prices include taxes</strong></p>
        </footer>
      </div>
    </div>
  );
}
