'use server';

// Every action finds the signed-in user itself and puts the ownership check
// inside the SQL. An id sent by the browser is never trusted on its own.

import { revalidatePath } from 'next/cache';
import { currentUser } from '@/lib/auth';
import { pgCode, q, tx } from '@/lib/db';
import { slugify } from '@/lib/money';

type Result = { error?: string };
const DENIED = 'You do not have access to change this menu.';
const FAILED = 'Could not save. Check your connection and try again.';

// restaurants the user ($1) may edit: owners and managers, not read-only staff
const MINE = `select r.id from restaurants r join memberships m on m.account_id = r.account_id
              where m.user_id = $1 and m.role in ('owner','manager')`;

async function write(sql: string, params: unknown[]): Promise<Result> {
  try {
    const user = await currentUser();
    if (!user) return { error: 'Please sign in again.' };
    const [row] = await q<{ slug: string }>(
      `with done as (${sql}) select r.slug from done join restaurants r on r.id = done.restaurant_id`,
      [user.id, ...params]);
    if (!row) return { error: DENIED };
    revalidatePath(`/m/${row.slug}`);
    return {};
  } catch (e) {
    if (pgCode(e) === '23514') return { error: 'That text is too long or the price is out of range.' };
    console.error('[dashboard action]', e);
    return { error: FAILED };
  }
}

export async function setItemAvailable(id: string, available: boolean) {
  return write(`update items set is_available = $3 where id = $2 and restaurant_id in (${MINE})
                returning restaurant_id`, [id, available]);
}

export async function removeItem(id: string) {
  return write(`delete from items where id = $2 and restaurant_id in (${MINE}) returning restaurant_id`, [id]);
}

export async function addItem(i: {
  restaurantId: string; categoryId: string; name: string; description: string | null;
  pricePaise: number; isVeg: boolean; position: number;
}) {
  // selecting from categories also proves the section belongs to this restaurant
  return write(
    `insert into items (restaurant_id, category_id, name, description, price_paise, is_veg, position)
     select c.restaurant_id, c.id, $4, $5, $6, $7, $8 from categories c
     where c.id = $3 and c.restaurant_id = $2 and c.restaurant_id in (${MINE})
     returning restaurant_id`,
    [i.restaurantId, i.categoryId, i.name, i.description, i.pricePaise, i.isVeg, i.position]);
}

export async function setBannerActive(id: string, active: boolean) {
  return write(`update banners set is_active = $3 where id = $2 and restaurant_id in (${MINE})
                returning restaurant_id`, [id, active]);
}

export async function addBanner(restaurantId: string, title: string, subtitle: string | null) {
  return write(
    `insert into banners (restaurant_id, title, subtitle, style, position)
     select r.id, $3, $4, (array['a','b','c'])[n.c % 3 + 1], n.c
     from restaurants r, lateral (select count(*)::int as c from banners b where b.restaurant_id = r.id) n
     where r.id = $2 and n.c < 5 and r.id in (${MINE})
     returning restaurant_id`, [restaurantId, title, subtitle]);
}

const suffix = () => Math.random().toString(36).slice(2, 6).padEnd(4, 'x');

// try the plain address first, then the same one with a short random ending
async function withSlug(name: string, make: (slug: string) => Promise<string | null>) {
  let base = slugify(name).slice(0, 50);
  if (base.length < 3) base = `menu-${suffix()}`;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const slug = await make(attempt === 0 ? base : `${base}-${suffix()}`);
      return slug ? { slug } : { error: DENIED };
    } catch (e) {
      if (pgCode(e) === '23514') return { error: 'That name is too long.' };
      if (pgCode(e) !== '23505') { console.error('[create]', e); return { error: FAILED }; }
    }
  }
  return { error: 'Could not create a unique menu address. Try a different name.' };
}

export async function createAccount(name: string, tagline: string | null): Promise<Result & { slug?: string }> {
  const user = await currentUser();
  if (!user) return { error: 'Please sign in again.' };
  return withSlug(name, (slug) => tx(async (c) => {
    // lock the user row, so a double click cannot create two accounts
    await c.query('select 1 from users where id = $1 for update', [user.id]);
    const had = await c.query<{ slug: string }>(
      `select r.slug from memberships m join restaurants r on r.account_id = m.account_id
       where m.user_id = $1 order by r.created_at limit 1`, [user.id]);
    if (had.rows[0]) return had.rows[0].slug;

    const a = await c.query<{ id: string }>('insert into accounts (name) values ($1) returning id', [name]);
    await c.query(`insert into memberships (account_id, user_id, role) values ($1, $2, 'owner')`, [a.rows[0].id, user.id]);
    const r = await c.query<{ id: string }>(
      'insert into restaurants (account_id, name, slug, tagline) values ($1, $2, $3, $4) returning id',
      [a.rows[0].id, name, slug, tagline]);
    await c.query(`insert into categories (restaurant_id, name, note, position) values
      ($1, 'Breakfast', '7 – 11:30 AM', 0), ($1, 'Main course', '12 PM onwards', 1), ($1, 'Beverages', 'All day', 2)`,
      [r.rows[0].id]);
    return slug;
  }));
}

export async function createOutlet(accountId: string, name: string): Promise<Result & { slug?: string }> {
  const user = await currentUser();
  if (!user) return { error: 'Please sign in again.' };
  return withSlug(name, (slug) => tx(async (c) => {
    const r = await c.query<{ id: string }>(
      `insert into restaurants (account_id, name, slug)
       select m.account_id, $3, $4 from memberships m
       where m.account_id = $2 and m.user_id = $1 and m.role in ('owner','manager') returning id`,
      [user.id, accountId, name, slug]);
    if (!r.rows[0]) return null;
    await c.query(`insert into categories (restaurant_id, name) values ($1, 'Menu')`, [r.rows[0].id]);
    return slug;
  }));
}
