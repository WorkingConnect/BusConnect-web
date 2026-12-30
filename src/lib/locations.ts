import { unstable_cache } from 'next/cache';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000/api';

export interface Location {
  id: string;
  name_en: string;
  name_si: string | null;
  name_ta: string | null;
}

/**
 * The bookable location catalog, via BusConnect-api's /public/locations
 * (list_bookable_locations(), 0084) — replaces the old direct-Supabase
 * public read. Cached across requests — the catalog changes rarely, and
 * re-fetching it on every page load added a real round-trip to every
 * request's TTFB for no benefit.
 */
export const listLocations = unstable_cache(
  async (): Promise<Location[]> => {
    try {
      const res = await fetch(`${API_BASE}/public/locations`);
      if (!res.ok) throw new Error(res.statusText);
      return await res.json();
    } catch (e) {
      console.error('listLocations: falling back to empty list —', (e as Error).message);
      return [];
    }
  },
  ['locations'],
  { revalidate: 300 },
);
