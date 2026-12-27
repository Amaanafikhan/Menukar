import 'server-only';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';

const g = globalThis as unknown as { menukarPool?: Pool };

function pool() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  if (!g.menukarPool) {
    // small pool and short idle time, so a free database can go to sleep
    g.menukarPool = new Pool({
      connectionString: process.env.DATABASE_URL, max: 3,
      idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000,
    });
    g.menukarPool.on('error', (e) => console.error('[db] idle connection dropped', e.message));
  }
  return g.menukarPool;
}

export async function q<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []) {
  return (await pool().query<T>(text, params)).rows;
}

export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query('begin');
    const out = await fn(c);
    await c.query('commit');
    return out;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export const pgCode = (e: unknown) => (e as { code?: string } | null)?.code;

// "today" for an Indian restaurant, not for a server running on UTC
export const TODAY = `(now() at time zone 'Asia/Kolkata')::date`;

export type Category = { id: string; name: string; note: string | null };
export type Item = {
  id: string; category_id: string; name: string; description: string | null;
  price_paise: number; is_veg: boolean; is_available: boolean;
};
export type Banner = { id: string; title: string; subtitle: string | null; style: string; is_active: boolean };

export async function loadMenu(restaurantId: string) {
  const [categories, items, banners] = await Promise.all([
    q<Category>('select id, name, note from categories where restaurant_id = $1 order by position, created_at', [restaurantId]),
    q<Item>(`select id, category_id, name, description, price_paise, is_veg, is_available
             from items where restaurant_id = $1 order by position, created_at`, [restaurantId]),
    q<Banner>('select id, title, subtitle, style, is_active from banners where restaurant_id = $1 order by position, created_at', [restaurantId]),
  ]);
  return { categories, items, banners };
}
