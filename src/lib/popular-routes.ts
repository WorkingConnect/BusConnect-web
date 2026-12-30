import { unstable_cache } from 'next/cache';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000/api';

export interface PopularRoute {
  routeCardId: string | null;
  routeId: string;
  name: string;
  durationMinutes: number | null;
  tripCount: number;
  todayCount: number;
  nextDateIso: string | null;
  imageUrl: string | null;
  minFare: number | null;
}

/**
 * "Popular routes" for the homepage — ranking/grouping now computed
 * server-side by BusConnect-api's PublicService (popular_route_card_activity,
 * 0062) rather than re-derived here from three separate Supabase reads.
 */
export async function listPopularRoutes(limit?: number): Promise<PopularRoute[]> {
  const all = await getAllPopularRoutes();
  return limit != null ? all.slice(0, limit) : all;
}

const getAllPopularRoutes = unstable_cache(
  async (): Promise<PopularRoute[]> => {
    try {
      const res = await fetch(`${API_BASE}/public/popular-routes`);
      if (!res.ok) throw new Error(res.statusText);
      return await res.json();
    } catch (e) {
      console.error('listPopularRoutes: could not load popular routes —', (e as Error).message);
      return [];
    }
  },
  ['popular-routes'],
  { revalidate: 60 },
);

export function formatDuration(minutes: number | null): string {
  if (minutes == null) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}
