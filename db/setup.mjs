// Creates the tables and the sample menu. Safe to run again: it never deletes data.
import { readFile } from 'node:fs/promises';
import pg from 'pg';

if (!process.env.DATABASE_URL) {
  console.warn('[db] DATABASE_URL is not set, so tables were not created.');
  process.exit(0);
}
const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
try {
  await c.query('begin');
  await c.query('select pg_advisory_xact_lock(726353)'); // two deploys at once take turns
  await c.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  const { rows } = await c.query(`select 1 from restaurants where slug = 'sample-menu'`);
  if (!rows.length) {
    const id = async (sql, p) => (await c.query(sql, p)).rows[0].id;
    const acc = await id(`insert into accounts (name) values ('Sample account') returning id`);
    const r = await id(`insert into restaurants (account_id, name, slug, tagline)
      values ($1, 'Sample Kitchen', 'sample-menu', 'A demo menu, not a real restaurant') returning id`, [acc]);
    const menu = [
      ['Breakfast', '7 – 11:30 AM', [['Masala dosa', 'Potato filling, chutney and sambar', 7000, true, true], ['Idli vada', 'Two idlis and one vada', 6000, true, false]]],
      ['Main course', '12 PM onwards', [['Veg biryani', 'With raita', 14000, true, true], ['Chicken curry', 'With two rotis', 19000, false, true]]],
      ['Beverages', 'All day', [['Filter coffee', null, 3000, true, true], ['Buttermilk', null, 2500, true, true]]],
    ];
    for (const [i, [name, note, items]] of menu.entries()) {
      const cat = await id('insert into categories (restaurant_id, name, note, position) values ($1,$2,$3,$4) returning id', [r, name, note, i]);
      for (const [k, x] of items.entries()) await c.query(
        `insert into items (restaurant_id, category_id, name, description, price_paise, is_veg, is_available, position)
         values ($1,$2,$3,$4,$5,$6,$7,$8)`, [r, cat, ...x, k]);
    }
    await c.query(`insert into banners (restaurant_id, title, subtitle) values ($1, 'Lunch combo at ₹160', 'Biryani and buttermilk, 12 to 3 PM')`, [r]);
  }
  await c.query('commit');
  console.log('[db] ready');
} catch (e) {
  await c.query('rollback').catch(() => {});
  console.error('[db] setup failed:', e.message);
  process.exitCode = 1;
} finally {
  await c.end();
}
