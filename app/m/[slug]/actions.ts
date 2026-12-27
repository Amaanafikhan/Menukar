'use server';

import { q, TODAY } from '@/lib/db';

// open to anyone, so it does exactly one thing: add 1 to today's counter
export async function recordScan(restaurantId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(String(restaurantId))) return;
  await q(`insert into scans (restaurant_id, day, count)
           select id, ${TODAY}, 1 from restaurants where id = $1
           on conflict (restaurant_id, day) do update set count = scans.count + 1`, [restaurantId]);
}
