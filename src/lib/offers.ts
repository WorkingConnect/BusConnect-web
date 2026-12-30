import { unstable_cache } from 'next/cache';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000/api';

export type OfferTheme = 'amber' | 'yellow' | 'pink' | 'blue' | 'green';

export interface Offer {
  id: string;
  title: string;
  code: string;
  validTill: string;
  terms: string[];
  theme: OfferTheme;
  imageUrl: string | null;
}

/**
 * Offers for the homepage "Offers for you" carousel and its detail page —
 * via BusConnect-api's /public/offers, replacing the old direct-Supabase
 * read. Display-only: copying a code doesn't validate or apply a discount
 * anywhere in the booking flow on its own.
 */
export const listOffers = unstable_cache(
  async (): Promise<Offer[]> => {
    try {
      const res = await fetch(`${API_BASE}/public/offers`);
      if (!res.ok) throw new Error(res.statusText);
      return await res.json();
    } catch (e) {
      console.error('listOffers: could not load offers —', (e as Error).message);
      return [];
    }
  },
  ['offers'],
  { revalidate: 60 },
);

export async function getOffer(id: string): Promise<Offer | null> {
  const offers = await listOffers();
  return offers.find((o) => o.id === id) ?? null;
}
